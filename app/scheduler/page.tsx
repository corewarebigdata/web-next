'use client';

import React, { useEffect, useState, useMemo } from 'react';
import dayjs, { Dayjs } from 'dayjs';
import {
  Typography,
  Card,
  Table,
  Tag,
  Button,
  Tabs,
  Select,
  Input,
  Switch,
  Descriptions,
  Statistic,
  Row,
  Col,
  Space,
  message,
  Collapse,
  Spin,
  DatePicker,
} from 'antd';
import {
  PlayCircleOutlined,
  SaveOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
} from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';

const { Title, Text } = Typography;

/* 时间格式化工具 - ClickHouse DateTime 处理 */
function formatTime(timeStr: string | null | undefined): string {
  if (!timeStr) return '-';
  try {
    // ClickHouse 返回的格式通常是 "2026-04-03 12:34:56" (UTC)
    // 需要保留原始时间显示，不做时区转换
    const date = new Date(timeStr + 'Z'); // 强制为 UTC 解析
    return date.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  } catch {
    return timeStr;
  }
}

/* 任务类型定义 */
interface Task {
  job_id: string;
  name: string;
  description: string;
  cron: string;
  timezone: string;
  enabled: boolean;
  category: string;
  layer?: string;
}

/* 类别颜色映射 */
const CATEGORY_COLOR: Record<string, string> = {
  '日常': 'blue',
  '周度': 'cyan',
  '月度': 'green',
  '季度': 'orange',
  '年度': 'purple',
};

const ALL_CATEGORIES = ['日常', '周度', '月度', '季度', '年度'];

export default function SchedulerPage() {
  const [config, setConfig] = useState<{ tasks: Task[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<string[]>(ALL_CATEGORIES);
  const [showDisabled, setShowDisabled] = useState(false);

  /* 加载配置 */
  useEffect(() => {
    fetch('/api/scheduler/config')
      .then((r) => r.json())
      .then((d) => setConfig(d))
      .catch(() => message.error('加载调度配置失败'))
      .finally(() => setLoading(false));
  }, []);

  const tasks = config?.tasks ?? [];

  const filteredTasks = useMemo(
    () =>
      tasks.filter(
        (t) => categoryFilter.includes(t.category) && (t.enabled || showDisabled),
      ),
    [tasks, categoryFilter, showDisabled],
  );

  if (loading) return <Spin size="large" style={{ marginTop: 100 }} />;

  return (
    <div>
      <Title level={3}>ETL 调度任务管理</Title>
      <Text type="secondary" style={{ display: 'block', marginBottom: 16 }}>
        配置和管理 Tushare ETL 定时任务调度（{tasks.length}个核心任务）
      </Text>

      {/* 筛选栏 */}
      <Space style={{ marginBottom: 16 }}>
        <Text type="secondary">按类别筛选：</Text>
        <Select
          mode="multiple"
          value={categoryFilter}
          onChange={setCategoryFilter}
          options={ALL_CATEGORIES.map((c) => ({ value: c, label: c }))}
          style={{ minWidth: 300 }}
          placeholder="选择分类"
        />
        <Switch
          checked={showDisabled}
          onChange={setShowDisabled}
          checkedChildren="显示禁用"
          unCheckedChildren="隐藏禁用"
        />
      </Space>

      <Tabs
        items={[
          {
            key: 'recent',
            label: '最近执行记录',
            children: <RecentLogsTab />,
          },
          {
            key: 'plan',
            label: '任务计划表',
            children: <PlanTab tasks={filteredTasks} />,
          },
          {
            key: 'config',
            label: '任务配置',
            children: (
              <ConfigTab
                tasks={filteredTasks}
                allConfig={config!}
                onUpdate={setConfig}
              />
            ),
          },
          {
            key: 'layer',
            label: 'ETL 层级执行',
            children: <LayerTab />,
          },
          {
            key: 'stats',
            label: '任务统计',
            children: <StatsTab tasks={tasks} />,
          },
        ]}
      />
    </div>
  );
}

/* ================================================================
 * 任务执行状态接口
 * ================================================================ */
interface JobExecution {
  run_id: string;
  job_id: string;
  job_name: string;
  submitted_at: string;  // ISO 字符串
  status: 'SUBMITTED' | 'RUNNING' | 'SUCCESS' | 'FAILED' | 'TIMEOUT';
  start_time?: string;
  end_time?: string;
  duration_sec?: number;
  error_message?: string;
}

/* ================================================================
 * 任务计划表 - 带日期选择、手动执行、状态追踪
 * ================================================================ */
function PlanTab({ tasks }: { tasks: Task[] }) {
  const [execDate, setExecDate] = React.useState<Dayjs | null>(null);
  const [execLoading, setExecLoading] = React.useState<string | null>(null);
  const [activeJobs, setActiveJobs] = React.useState<JobExecution[]>([]);  // 正在追踪的任务

  const groupedByCategory = useMemo(() => {
    const map: Record<string, Task[]> = {};
    for (const t of tasks) {
      (map[t.category] ??= []).push(t);
    }
    return map;
  }, [tasks]);

  // 轮询正在执行的任务状态
  React.useEffect(() => {
    const pendingJobs = activeJobs.filter(
      j => j.status === 'SUBMITTED' || j.status === 'RUNNING'
    );
    if (pendingJobs.length === 0) return;

    const timer = setInterval(async () => {
      for (const job of pendingJobs) {
        // 超 15 分钟标记为超时
        const elapsed = Date.now() - new Date(job.submitted_at).getTime();
        if (elapsed > 15 * 60 * 1000) {
          setActiveJobs(prev =>
            prev.map(j => (j.run_id === job.run_id ? { ...j, status: 'TIMEOUT' } : j))
          );
          continue;
        }

        try {
          const res = await fetch(`/api/scheduler/job/status?run_id=${job.run_id}`);
          if (!res.ok) continue;
          const data = await res.json() as Partial<JobExecution>;

          setActiveJobs(prev =>
            prev.map(j =>
              j.run_id === job.run_id
                ? { ...j, ...data }
                : j
            )
          );

          // 如果已完成，3 秒后自动移除卡片
          if (data.status && (data.status === 'SUCCESS' || data.status === 'FAILED')) {
            setTimeout(() => {
              setActiveJobs(prev => prev.filter(x => x.run_id !== job.run_id));
            }, 3000);
          }
        } catch (e) {
          console.warn(`轮询失败 [${job.run_id}]:`, e);
        }
      }
    }, 3000);  // 3 秒轮询一次

    return () => clearInterval(timer);
  }, [activeJobs]);

  const handleExecute = async (task: Task) => {
    setExecLoading(task.job_id);
    try {
      const body: Record<string, string> = { job_id: task.job_id };
      if (execDate) {
        body.date = execDate.format('YYYYMMDD');
      }

      const res = await fetch('/api/scheduler/job/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();

      if (data.success) {
        // 添加到追踪列表
        setActiveJobs(prev => [
          {
            run_id: data.run_id,
            job_id: task.job_id,
            job_name: task.name,
            submitted_at: data.submitted_at,
            status: 'SUBMITTED',
          },
          ...prev,
        ]);
        message.info(`${task.name} 已提交，正在追踪状态...`);
      } else {
        message.error(data.message || '执行失败');
      }
    } catch (e) {
      message.error(String(e));
    } finally {
      setExecLoading(null);
    }
  };

  const columns: ColumnsType<Task> = [
    {
      title: '任务名称',
      dataIndex: 'name',
      key: 'name',
      render: (v: string) => <Text strong>{v}</Text>,
    },
    {
      title: '时间表',
      dataIndex: 'cron',
      key: 'cron',
      render: (v: string) => (
        <code style={{ background: '#2a2a3a', padding: '2px 8px', borderRadius: 4, fontSize: 11 }}>{v}</code>
      ),
    },
    {
      title: '说明',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
    },
    {
      title: '状态',
      dataIndex: 'enabled',
      key: 'enabled',
      width: 80,
      render: (v: boolean) =>
        v ? (
          <Tag icon={<CheckCircleOutlined />} color="success">启用</Tag>
        ) : (
          <Tag icon={<CloseCircleOutlined />} color="error">禁用</Tag>
        ),
    },
    {
      title: '操作',
      key: 'action',
      width: 100,
      render: (_: unknown, record: Task) => (
        <Button
          type="primary"
          size="small"
          icon={<PlayCircleOutlined />}
          loading={execLoading === record.job_id}
          onClick={() => handleExecute(record)}
        >
          执行
        </Button>
      ),
    },
  ];

  const items = ALL_CATEGORIES
    .filter((cat) => groupedByCategory[cat]?.length)
    .map((cat) => ({
      key: cat,
      label: `${cat}任务 (${groupedByCategory[cat].length}个)`,
      children: (
        <Table
          dataSource={groupedByCategory[cat]}
          columns={columns}
          rowKey="job_id"
          pagination={false}
          size="small"
        />
      ),
    }));

  // 状态 Tag 样式
  const statusTagMap: Record<JobExecution['status'], { color: string; icon: string }> = {
    SUBMITTED: { color: 'blue', icon: '📬' },
    RUNNING: { color: 'processing', icon: '⏳' },
    SUCCESS: { color: 'success', icon: '✅' },
    FAILED: { color: 'error', icon: '❌' },
    TIMEOUT: { color: 'warning', icon: '⚠️' },
  };

  return (
    <div>
      <Card style={{ marginBottom: 16 }} size="small">
        <Space>
          <Text type="secondary">执行日期（可选）：</Text>
          <DatePicker
            value={execDate}
            onChange={(d) => setExecDate(d)}
            placeholder="默认为今天"
            style={{ width: 200 }}
          />
          {execDate && (
            <Button
              type="text"
              size="small"
              onClick={() => setExecDate(null)}
            >
              清除
            </Button>
          )}
        </Space>
      </Card>

      {/* 近期执行状态卡片 */}
      {activeJobs.length > 0 && (
        <Card
          title={`近期执行状态 (${activeJobs.length})`}
          variant="borderless"
          style={{ marginBottom: 16 }}
          size="small"
          extra={
            <Button
              type="text"
              size="small"
              onClick={() => setActiveJobs([])}
            >
              清空
            </Button>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {activeJobs.map((job) => {
              const cfg = statusTagMap[job.status];
              const submittedTime = new Date(job.submitted_at);
              const durationStr = job.duration_sec
                ? `${job.duration_sec.toFixed(1)}s`
                : job.status === 'RUNNING' || job.status === 'SUBMITTED'
                ? `${((Date.now() - submittedTime.getTime()) / 1000).toFixed(0)}s`
                : '-';

              return (
                <div
                  key={job.run_id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '8px 12px',
                    background: '#f5f5f5',
                    borderRadius: 4,
                    fontSize: 12,
                  }}
                >
                  <Text strong style={{ minWidth: 150 }}>
                    {job.job_name}
                  </Text>
                  <Tag color={cfg.color} style={{ margin: 0 }}>
                    {cfg.icon} {job.status}
                  </Tag>
                  <Text type="secondary">
                    {submittedTime.toLocaleTimeString('zh-CN')}
                  </Text>
                  <Text type="secondary">
                    耗时: {durationStr}
                  </Text>
                  {job.status === 'FAILED' && job.error_message && (
                    <Text type="danger" ellipsis title={job.error_message}>
                      {job.error_message}
                    </Text>
                  )}
                  <div style={{ flex: 1 }} />
                  <Button
                    type="text"
                    size="small"
                    onClick={() =>
                      setActiveJobs(prev =>
                        prev.filter(j => j.run_id !== job.run_id)
                      )
                    }
                  >
                    关闭
                  </Button>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <Collapse defaultActiveKey={['日常']} items={items} />
    </div>
  );
}

/* ================================================================
 * 任务配置
 * ================================================================ */
function ConfigTab({
  tasks,
  allConfig,
  onUpdate,
}: {
  tasks: Task[];
  allConfig: { tasks: Task[] };
  onUpdate: (cfg: { tasks: Task[] }) => void;
}) {
  const [selectedJobId, setSelectedJobId] = useState<string>(tasks[0]?.job_id ?? '');
  const [editCron, setEditCron] = useState('');
  const [editEnabled, setEditEnabled] = useState(true);
  const [saving, setSaving] = useState(false);

  const selectedTask = tasks.find((t) => t.job_id === selectedJobId);

  /* 选中任务变化时同步表单 */
  useEffect(() => {
    if (selectedTask) {
      setEditCron(selectedTask.cron);
      setEditEnabled(selectedTask.enabled);
    }
  }, [selectedJobId, selectedTask]);

  const handleSave = async () => {
    if (!selectedTask) return;
    setSaving(true);

    const updatedTasks = allConfig.tasks.map((t) =>
      t.job_id === selectedJobId ? { ...t, cron: editCron, enabled: editEnabled } : t,
    );
    const updatedConfig = { ...allConfig, tasks: updatedTasks };

    try {
      const res = await fetch('/api/scheduler/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedConfig),
      });
      const data = await res.json();
      if (data.success) {
        onUpdate(updatedConfig);
        message.success(`配置已保存: ${selectedTask.name}`);
      } else {
        message.error(`保存失败: ${data.error}`);
      }
    } catch (e) {
      message.error(String(e));
    } finally {
      setSaving(false);
    }
  };

  if (!selectedTask) return <Text type="secondary">无可配置任务</Text>;

  return (
    <Card variant="borderless">
      <Row gutter={16} align="bottom">
        <Col span={10}>
          <Text type="secondary" style={{ display: 'block', marginBottom: 4 }}>选择要配置的任务</Text>
          <Select
            value={selectedJobId}
            onChange={setSelectedJobId}
            options={tasks.map((t) => ({ value: t.job_id, label: t.name }))}
            style={{ width: '100%' }}
          />
        </Col>
      </Row>

      <Descriptions
        bordered
        column={2}
        size="small"
        style={{ marginTop: 16, marginBottom: 16 }}
      >
        <Descriptions.Item label="任务ID">{selectedTask.job_id}</Descriptions.Item>
        <Descriptions.Item label="分类">
          <Tag color={CATEGORY_COLOR[selectedTask.category]}>{selectedTask.category}</Tag>
        </Descriptions.Item>
        <Descriptions.Item label="Cron 表达式">
          <code>{selectedTask.cron}</code>
        </Descriptions.Item>
        <Descriptions.Item label="时区">{selectedTask.timezone}</Descriptions.Item>
        <Descriptions.Item label="说明" span={2}>{selectedTask.description}</Descriptions.Item>
      </Descriptions>

      <Row gutter={16} align="bottom">
        <Col span={8}>
          <Text type="secondary" style={{ display: 'block', marginBottom: 4 }}>修改 Cron 表达式</Text>
          <Input value={editCron} onChange={(e) => setEditCron(e.target.value)} />
        </Col>
        <Col span={4}>
          <Text type="secondary" style={{ display: 'block', marginBottom: 4 }}>启用任务</Text>
          <Switch checked={editEnabled} onChange={setEditEnabled} />
        </Col>
        <Col span={4}>
          <Button
            type="primary"
            icon={<SaveOutlined />}
            loading={saving}
            onClick={handleSave}
            block
          >
            保存配置
          </Button>
        </Col>
      </Row>

      <Collapse
        ghost
        style={{ marginTop: 16 }}
        items={[{
          key: 'help',
          label: 'Cron 表达式说明',
          children: (
            <div style={{ color: '#aaa', fontSize: 12 }}>
              <p>格式：<strong>分 时 日 月 周</strong></p>
              <p><code>30 16 * * 1-5</code> = 工作日 16:30</p>
              <p><code>0 21 * * 1-5</code> = 工作日 21:00</p>
              <p><code>0 8 1 * *</code> = 每月1日 08:00</p>
              <p><code>0 9 1 4,7,10 *</code> = 季报月1日 09:00</p>
            </div>
          ),
        }]}
      />
    </Card>
  );
}

/* ================================================================
 * 最近执行记录
 * ================================================================ */
interface ScheduleLog {
  run_id: string;
  task_name: string;
  layer: string;
  domain: string;
  status: 'SUCCESS' | 'FAILED' | 'RUNNING' | 'SKIPPED';
  start_time: string;
  end_time: string | null;
  duration_sec: number | null;
  row_count: number | null;
  error_message: string | null;
  triggered_by: string;
  trade_date: string | null;
}

function RecentLogsTab() {
  const [logs, setLogs] = useState<ScheduleLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<string>('');
  const [filterLayer, setFilterLayer] = useState<string>('');
  const [limit, setLimit] = useState(50);

  useEffect(() => {
    const fetchLogs = async () => {
      setLoading(true);
      try {
        let url = `/api/scheduler/logs?limit=${limit}`;
        if (filterStatus) url += `&status=${filterStatus}`;
        if (filterLayer) url += `&layer=${filterLayer}`;

        const res = await fetch(url);
        if (!res.ok) throw new Error('获取日志失败');
        const data = await res.json();
        setLogs(data);
      } catch (e) {
        message.error(String(e));
      } finally {
        setLoading(false);
      }
    };

    fetchLogs();
  }, [filterStatus, filterLayer, limit]);

  const statusColors: Record<string, string> = {
    SUCCESS: 'success',
    FAILED: 'error',
    RUNNING: 'processing',
    SKIPPED: 'default',
  };

  const columns: ColumnsType<ScheduleLog> = [
    {
      title: '时间',
      dataIndex: 'start_time',
      key: 'start_time',
      width: 170,
      render: (v: string) => (
        <Text type="secondary" style={{ fontSize: 12 }}>
          {formatTime(v)}
        </Text>
      ),
      sorter: (a, b) => new Date(a.start_time + 'Z').getTime() - new Date(b.start_time + 'Z').getTime(),
    },
    {
      title: '任务',
      dataIndex: 'task_name',
      key: 'task_name',
      width: 130,
      render: (v: string) => <Text strong>{v}</Text>,
    },
    {
      title: '层',
      dataIndex: 'layer',
      key: 'layer',
      width: 60,
      render: (v: string) => <Tag color="blue">{v}</Tag>,
    },
    {
      title: '域',
      dataIndex: 'domain',
      key: 'domain',
      width: 70,
      render: (v: string) => (v ? <Text type="secondary">{v}</Text> : '-'),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (v: string) => (
        <Tag
          icon={
            v === 'SUCCESS' ? <CheckCircleOutlined /> :
            v === 'FAILED' ? <CloseCircleOutlined /> :
            v === 'RUNNING' ? '⏳' : '⏭️'
          }
          color={statusColors[v]}
        >
          {v}
        </Tag>
      ),
      filters: [
        { text: '成功', value: 'SUCCESS' },
        { text: '失败', value: 'FAILED' },
        { text: '运行中', value: 'RUNNING' },
        { text: '跳过', value: 'SKIPPED' },
      ],
      onFilter: (value, record) => record.status === value,
    },
    {
      title: '耗时(s)',
      dataIndex: 'duration_sec',
      key: 'duration_sec',
      width: 80,
      render: (v: number | null) =>
        v !== null ? <Text type="secondary">{v.toFixed(1)}</Text> : '-',
      sorter: (a, b) => (a.duration_sec ?? 0) - (b.duration_sec ?? 0),
    },
    {
      title: '行数',
      dataIndex: 'row_count',
      key: 'row_count',
      width: 70,
      render: (v: number | null) =>
        v !== null ? <Text type="secondary">{v.toLocaleString()}</Text> : '-',
    },
    {
      title: '触发方式',
      dataIndex: 'triggered_by',
      key: 'triggered_by',
      width: 80,
      render: (v: string) => {
        const colorMap: Record<string, string> = {
          scheduler: 'cyan',
          manual: 'orange',
          pipeline: 'green',
        };
        return <Tag color={colorMap[v] || 'default'}>{v}</Tag>;
      },
    },
  ];

  // 展开行显示错误信息
  const expandedRowRender = (record: ScheduleLog) => {
    if (!record.error_message && record.status !== 'FAILED') {
      return null;
    }
    return (
      <div>
        {record.error_message && (
          <div>
            <Text type="secondary" strong>错误信息：</Text>
            <div style={{
              background: '#2a2a3a',
              padding: 8,
              borderRadius: 4,
              marginTop: 4,
              fontSize: 11,
              color: '#f44336',
              maxHeight: 200,
              overflow: 'auto',
              fontFamily: 'monospace',
            }}>
              {record.error_message}
            </div>
          </div>
        )}
        {record.trade_date && (
          <div style={{ marginTop: 8 }}>
            <Text type="secondary" strong>交易日期：</Text>
            <Text type="secondary">{record.trade_date}</Text>
          </div>
        )}
        {record.end_time && (
          <div style={{ marginTop: 8 }}>
            <Text type="secondary" strong>结束时间：</Text>
            <Text type="secondary">
              {formatTime(record.end_time)}
            </Text>
          </div>
        )}
      </div>
    );
  };

  return (
    <div>
      <Space style={{ marginBottom: 16 }} wrap>
        <Select
          placeholder="按状态筛选"
          value={filterStatus}
          onChange={setFilterStatus}
          style={{ width: 120 }}
          allowClear
          options={[
            { value: 'SUCCESS', label: '成功' },
            { value: 'FAILED', label: '失败' },
            { value: 'RUNNING', label: '运行中' },
            { value: 'SKIPPED', label: '跳过' },
          ]}
        />
        <Select
          placeholder="按层级筛选"
          value={filterLayer}
          onChange={setFilterLayer}
          style={{ width: 120 }}
          allowClear
          options={[
            { value: 'ODS', label: 'ODS' },
            { value: 'DIM', label: 'DIM' },
            { value: 'DWD', label: 'DWD' },
            { value: 'ADS', label: 'ADS' },
            { value: 'FACTOR', label: 'FACTOR' },
          ]}
        />
        <Select
          placeholder="显示条数"
          value={limit}
          onChange={setLimit}
          style={{ width: 100 }}
          options={[
            { value: 20, label: '20 条' },
            { value: 50, label: '50 条' },
            { value: 100, label: '100 条' },
            { value: 500, label: '500 条' },
          ]}
        />
        <Button
          type="primary"
          loading={loading}
          onClick={() => {
            setLoading(true);
            const url = `/api/scheduler/logs?limit=${limit}${filterStatus ? `&status=${filterStatus}` : ''}${filterLayer ? `&layer=${filterLayer}` : ''}`;
            fetch(url).then(r => r.json()).then(d => setLogs(d)).finally(() => setLoading(false));
          }}
        >
          刷新
        </Button>
      </Space>

      <Spin spinning={loading}>
        <Table
          dataSource={logs}
          columns={columns}
          rowKey="run_id"
          size="small"
          pagination={{ pageSize: 20, showSizeChanger: true }}
          expandable={{
            expandedRowRender,
            expandRowByClick: true,
          }}
        />
      </Spin>
    </div>
  );
}

/* ================================================================
 * 任务统计
 * ================================================================ */
interface SchedulerStats {
  layer_stats: Array<{
    layer: string;
    success_count: number;
    failed_count: number;
    skipped_count: number;
    total_count: number;
    avg_duration: number;
  }>;
  task_stats: Array<{
    task_name: string;
    layer: string;
    exec_count: number;
    success_count: number;
    failed_count: number;
    skipped_count: number;
    success_rate: number;
    avg_duration: number;
    last_exec_time: string | null;
    last_exec_status: string | null;
    last_failed_time: string | null;
  }>;
  triggered_by_stats: Array<{
    triggered_by: string;
    count: number;
  }>;
  total_executions: number;
  total_success: number;
  total_failed: number;
  success_rate: number;
}

interface TaskDetail {
  duration_series: Array<{ exec_date: string; duration_sec: number; status: string }>;
  summary: { min_sec: number; avg_sec: number; p90_sec: number; max_sec: number; success_count: number; failed_count: number };
  recent_failures: Array<{ start_time: string; duration_sec: number | null; trade_date: string | null; error_message: string | null }>;
  last_execution: { last_exec_time: string | null; last_exec_status: string | null; last_failed_time: string | null };
}

/* ================================================================
 * 任务详情面板（展开行内容）
 * ================================================================ */
function TaskDetailPanel({ detail }: { detail?: TaskDetail }) {
  if (!detail) {
    return <Text type="secondary">加载中...</Text>;
  }

  const { duration_series, summary, recent_failures, last_execution } = detail;

  // 找到最大耗时用于归一化
  const maxDuration = Math.max(...duration_series.map(d => d.duration_sec || 0), 1);

  return (
    <div>
      {/* 最近执行时间统计 */}
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={8}>
          <Card variant="borderless" size="small">
            <Text type="secondary" style={{ fontSize: 12 }}>最后执行</Text>
            <div style={{ marginTop: 4, fontSize: 12 }}>
              {last_execution.last_exec_time ? (
                <>
                  <Text strong>{formatTime(last_execution.last_exec_time)}</Text>
                  <br />
                  <Tag color={last_execution.last_exec_status === 'SUCCESS' ? 'green' : 'red'} style={{ fontSize: 11, marginTop: 4 }}>
                    {last_execution.last_exec_status}
                  </Tag>
                </>
              ) : (
                <Text type="secondary">无数据</Text>
              )}
            </div>
          </Card>
        </Col>
        <Col span={8}>
          <Card variant="borderless" size="small">
            <Text type="secondary" style={{ fontSize: 12 }}>最近失败</Text>
            <div style={{ marginTop: 4, fontSize: 12 }}>
              {last_execution.last_failed_time ? (
                <Text strong>{formatTime(last_execution.last_failed_time)}</Text>
              ) : (
                <Text type="success">无失败记录</Text>
              )}
            </div>
          </Card>
        </Col>
        <Col span={8}>
          <Card variant="borderless" size="small">
            <Text type="secondary" style={{ fontSize: 12 }}>成功率</Text>
            <div style={{ marginTop: 4, fontSize: 12 }}>
              <Text strong>
                {summary.success_count + summary.failed_count > 0
                  ? `${((summary.success_count / (summary.success_count + summary.failed_count)) * 100).toFixed(1)}%`
                  : 'N/A'}
              </Text>
            </div>
          </Card>
        </Col>
      </Row>

      <Row gutter={16}>
      {/* 左栏：耗时分布 */}
      <Col span={12}>
        <Card title="执行耗时分布" variant="borderless" size="small">
          <Row gutter={8} style={{ marginBottom: 16 }}>
            <Col span={6}>
              <Card variant="borderless" style={{ textAlign: 'center' }}>
                <Statistic title="最小(s)" value={summary.min_sec} precision={2} />
              </Card>
            </Col>
            <Col span={6}>
              <Card variant="borderless" style={{ textAlign: 'center' }}>
                <Statistic title="平均(s)" value={summary.avg_sec} precision={2} />
              </Card>
            </Col>
            <Col span={6}>
              <Card variant="borderless" style={{ textAlign: 'center' }}>
                <Statistic title="P90(s)" value={summary.p90_sec} precision={2} />
              </Card>
            </Col>
            <Col span={6}>
              <Card variant="borderless" style={{ textAlign: 'center' }}>
                <Statistic title="最大(s)" value={summary.max_sec} precision={2} />
              </Card>
            </Col>
          </Row>

          {/* 耗时序列条形图 */}
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 1, height: 150, background: '#f5f5f5', padding: 8, borderRadius: 4 }}>
            {duration_series.map((item, idx) => (
              <div
                key={idx}
                style={{
                  flex: 1,
                  background: item.status === 'SUCCESS' ? '#4caf50' : '#f44336',
                  height: `${(item.duration_sec / maxDuration) * 100}%`,
                  borderRadius: 2,
                  opacity: 0.8,
                }}
                title={`${item.exec_date}: ${item.duration_sec.toFixed(1)}s (${item.status})`}
              />
            ))}
          </div>
          <div style={{ marginTop: 8, fontSize: 11, color: '#666', display: 'flex', gap: 16 }}>
            <span>绿色 = 成功</span>
            <span>红色 = 失败</span>
            <span style={{ marginLeft: 'auto' }}>共 {duration_series.length} 次执行</span>
          </div>
        </Card>
      </Col>

      {/* 右栏：失败原因 */}
      <Col span={12}>
        <Card title="近期失败原因" variant="borderless" size="small">
          {recent_failures.length === 0 ? (
            <Text type="success">暂无失败记录</Text>
          ) : (
            <Collapse
              items={recent_failures.map((failure, idx) => ({
                key: idx,
                label: (
                  <span>
                    <Tag color="error">失败</Tag>
                    <Text type="secondary" style={{ marginLeft: 8, fontSize: 12 }}>
                      {formatTime(failure.start_time)} | 耗时 {failure.duration_sec?.toFixed(2)}s
                    </Text>
                  </span>
                ),
                children: (
                  <div>
                    <div style={{ marginBottom: 8 }}>
                      <Text type="secondary" strong>错误信息：</Text>
                    </div>
                    <div
                      style={{
                        background: '#2a2a3a',
                        padding: 8,
                        borderRadius: 4,
                        fontSize: 11,
                        color: '#f44336',
                        maxHeight: 200,
                        overflow: 'auto',
                        fontFamily: 'monospace',
                        wordBreak: 'break-all',
                      }}
                    >
                      {failure.error_message || '(无错误信息)'}
                    </div>
                    {failure.trade_date && (
                      <div style={{ marginTop: 8 }}>
                        <Text type="secondary" strong>交易日期：</Text>
                        <Text type="secondary" style={{ marginLeft: 8 }}>{failure.trade_date}</Text>
                      </div>
                    )}
                  </div>
                ),
              }))}
            />
          )}
        </Card>
      </Col>
      </Row>
    </div>
  );
}

function StatsTab({ tasks }: { tasks: Task[] }) {
  const [stats, setStats] = useState<SchedulerStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [days, setDays] = useState(7);
  const [expandedRowKeys, setExpandedRowKeys] = useState<string[]>([]);
  const [taskDetailCache, setTaskDetailCache] = useState<Record<string, TaskDetail>>({});

  useEffect(() => {
    const fetchStats = async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/scheduler/stats?days=${days}`);
        if (!res.ok) throw new Error('获取统计数据失败');
        const data = await res.json();
        setStats(data);
      } catch (e) {
        message.error(String(e));
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, [days]);

  type TaskStatRow = SchedulerStats['task_stats'][0];
  const taskColumns: ColumnsType<TaskStatRow> = [
    {
      title: '任务名',
      dataIndex: 'task_name',
      key: 'task_name',
      width: 150,
      render: (v: string) => <Text strong>{v}</Text>,
    },
    {
      title: '层',
      dataIndex: 'layer',
      key: 'layer',
      width: 70,
      render: (v: string) => <Tag color="blue">{v}</Tag>,
    },
    {
      title: '执行次数',
      dataIndex: 'exec_count',
      key: 'exec_count',
      width: 100,
      sorter: (a, b) => a.exec_count - b.exec_count,
    },
    {
      title: '成功',
      dataIndex: 'success_count',
      key: 'success_count',
      width: 80,
      render: (v: number) => <Text type="success">{v}</Text>,
    },
    {
      title: '失败',
      dataIndex: 'failed_count',
      key: 'failed_count',
      width: 80,
      render: (v: number) => (v > 0 ? <Text type="danger">{v}</Text> : <Text type="secondary">{v}</Text>),
    },
    {
      title: '成功率',
      dataIndex: 'success_rate',
      key: 'success_rate',
      width: 100,
      render: (v: number) => {
        const color = v >= 90 ? '#4caf50' : v >= 70 ? '#ff9800' : '#f44336';
        return <Text style={{ color }}>{v}%</Text>;
      },
      sorter: (a, b) => a.success_rate - b.success_rate,
    },
    {
      title: '平均耗时(s)',
      dataIndex: 'avg_duration',
      key: 'avg_duration',
      width: 100,
      render: (v: number) => <Text type="secondary">{v.toFixed(2)}</Text>,
      sorter: (a, b) => a.avg_duration - b.avg_duration,
    },
    {
      title: '最后执行',
      dataIndex: 'last_exec_time',
      key: 'last_exec_time',
      width: 170,
      render: (v: string | null, record: TaskStatRow) => (
        <div>
          <div style={{ fontSize: 12 }}>{formatTime(v)}</div>
          <Tag color={record.last_exec_status === 'SUCCESS' ? 'green' : 'red'} style={{ fontSize: 10, marginTop: 4 }}>
            {record.last_exec_status || '-'}
          </Tag>
        </div>
      ),
      sorter: (a, b) => {
        const timeA = new Date(a.last_exec_time + 'Z').getTime();
        const timeB = new Date(b.last_exec_time + 'Z').getTime();
        return timeA - timeB;
      },
    },
    {
      title: '最近失败',
      dataIndex: 'last_failed_time',
      key: 'last_failed_time',
      width: 170,
      render: (v: string | null) => (
        <Text type={v ? 'danger' : 'success'} style={{ fontSize: 12 }}>
          {formatTime(v) || '无'}
        </Text>
      ),
      sorter: (a, b) => {
        const timeA = a.last_failed_time ? new Date(a.last_failed_time + 'Z').getTime() : -1;
        const timeB = b.last_failed_time ? new Date(b.last_failed_time + 'Z').getTime() : -1;
        return timeA - timeB;
      },
    },
  ];

  if (loading) return <Spin size="large" style={{ marginTop: 100 }} />;

  if (!stats) {
    return <Text type="secondary">无法加载统计数据</Text>;
  }

  return (
    <div>
      <Space style={{ marginBottom: 16 }}>
        <Text type="secondary">统计周期：</Text>
        <Select
          value={days}
          onChange={setDays}
          options={[
            { value: 1, label: '最近 1 天' },
            { value: 7, label: '最近 7 天' },
            { value: 30, label: '最近 30 天' },
            { value: 90, label: '最近 90 天' },
          ]}
          style={{ width: 150 }}
        />
      </Space>

      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col span={6}>
          <Card variant="borderless">
            <Statistic
              title="总执行次数"
              value={stats.total_executions}
              valueStyle={{ color: '#2196f3' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card variant="borderless">
            <Statistic
              title="成功"
              value={stats.total_success}
              valueStyle={{ color: '#4caf50' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card variant="borderless">
            <Statistic
              title="失败"
              value={stats.total_failed}
              valueStyle={{ color: '#f44336' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card variant="borderless">
            <Statistic
              title="成功率"
              value={stats.success_rate}
              suffix="%"
              valueStyle={{ color: stats.success_rate >= 90 ? '#4caf50' : '#ff9800' }}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col span={12}>
          <Card title="按层统计" variant="borderless" size="small">
            {stats.layer_stats.map((item) => (
              <div key={item.layer} style={{ marginBottom: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <Text strong>{item.layer}</Text>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    成功:{item.success_count} 失败:{item.failed_count} 平均耗时:{item.avg_duration.toFixed(1)}s
                  </Text>
                </div>
                <div style={{ display: 'flex', gap: 2, height: 20 }}>
                  <div
                    style={{
                      background: '#4caf50',
                      height: '100%',
                      width: `${(item.success_count / item.total_count) * 100}%`,
                      borderRadius: 2,
                    }}
                    title={`成功: ${item.success_count}`}
                  />
                  <div
                    style={{
                      background: '#f44336',
                      height: '100%',
                      width: `${(item.failed_count / item.total_count) * 100}%`,
                      borderRadius: 2,
                    }}
                    title={`失败: ${item.failed_count}`}
                  />
                  <div
                    style={{
                      background: '#ccc',
                      height: '100%',
                      width: `${(item.skipped_count / item.total_count) * 100}%`,
                      borderRadius: 2,
                    }}
                    title={`跳过: ${item.skipped_count}`}
                  />
                </div>
              </div>
            ))}
          </Card>
        </Col>
        <Col span={12}>
          <Card title="按触发方式统计" variant="borderless" size="small">
            {stats.triggered_by_stats.map((item) => (
              <div key={item.triggered_by} style={{ display: 'flex', alignItems: 'center', marginBottom: 8 }}>
                <Tag color="cyan" style={{ minWidth: 80 }}>
                  {item.triggered_by}
                </Tag>
                <div
                  style={{
                    background: '#2196f3',
                    height: 20,
                    width: `${(item.count / stats.total_executions) * 100}%`,
                    borderRadius: 4,
                    marginLeft: 8,
                    minWidth: 20,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 11,
                    color: '#fff',
                  }}
                >
                  {item.count}
                </div>
              </div>
            ))}
          </Card>
        </Col>
      </Row>

      <Card title="任务执行详情（点击行查看详细）" variant="borderless" size="small">
        <Table
          dataSource={stats.task_stats}
          columns={taskColumns}
          rowKey="task_name"
          pagination={{ pageSize: 20, showSizeChanger: true }}
          size="small"
          expandable={{
            expandedRowKeys,
            onExpand: async (expanded, record) => {
              if (expanded && !taskDetailCache[record.task_name]) {
                try {
                  const res = await fetch(`/api/scheduler/task-detail?task_name=${encodeURIComponent(record.task_name)}&days=30`);
                  if (!res.ok) throw new Error('获取任务详情失败');
                  const data = await res.json();
                  setTaskDetailCache(prev => ({ ...prev, [record.task_name]: data }));
                } catch (e) {
                  message.error(String(e));
                }
              }
              setExpandedRowKeys(
                expanded
                  ? [...expandedRowKeys, record.task_name]
                  : expandedRowKeys.filter(k => k !== record.task_name)
              );
            },
            expandedRowRender: (record) => <TaskDetailPanel detail={taskDetailCache[record.task_name]} />,
          }}
        />
      </Card>
    </div>
  );
}

/* ================================================================
 * ETL 层级执行
 * ================================================================ */
function LayerTab() {
  const [layer, setLayer] = useState<'ODS' | 'DIM' | 'DWD' | 'ADS' | 'FACTOR'>('ODS');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<
    Array<{ time: string; layer: string; success: boolean; message: string }>
  >([]);

  const handleETL = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/etl/layer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ layer }),
      });
      const data = await res.json();

      setResults((prev) => [
        {
          time: new Date().toLocaleTimeString('zh-CN'),
          layer,
          success: res.ok,
          message: res.ok ? data.message : data.error,
        },
        ...prev,
      ]);

      if (res.ok) {
        message.success(data.message);
      } else {
        message.error(data.error);
      }
    } catch (e) {
      const errorMsg = String(e);
      setResults((prev) => [
        {
          time: new Date().toLocaleTimeString('zh-CN'),
          layer,
          success: false,
          message: errorMsg,
        },
        ...prev,
      ]);
      message.error(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const columns: ColumnsType<typeof results[0]> = [
    {
      title: '时间',
      dataIndex: 'time',
      key: 'time',
      width: 100,
      render: (v: string) => <Text type="secondary">{v}</Text>,
    },
    {
      title: '层级',
      dataIndex: 'layer',
      key: 'layer',
      width: 80,
      render: (v: string) => <Tag color="blue">{v}</Tag>,
    },
    {
      title: '状态',
      dataIndex: 'success',
      key: 'success',
      width: 80,
      render: (v: boolean) =>
        v ? (
          <Tag icon={<CheckCircleOutlined />} color="success">
            成功
          </Tag>
        ) : (
          <Tag icon={<CloseCircleOutlined />} color="error">
            失败
          </Tag>
        ),
    },
    {
      title: '消息',
      dataIndex: 'message',
      key: 'message',
      render: (v: string) => <Text type={v.includes('成功') ? 'success' : 'danger'}>{v}</Text>,
    },
  ];

  return (
    <div>
      <Card title="执行 ETL 层级" variant="borderless" style={{ marginBottom: 16 }}>
        <Row gutter={16} align="bottom">
          <Col span={8}>
            <Text type="secondary" style={{ display: 'block', marginBottom: 8 }}>
              选择要执行的 ETL 层级
            </Text>
            <Select
              value={layer}
              onChange={setLayer}
              options={[
                {
                  value: 'ODS',
                  label: '▶ ODS - 原始数据层 (从 Tushare 拉取数据)',
                },
                {
                  value: 'DIM',
                  label: '▶ DIM - 维度层 (构建维度表)',
                },
                {
                  value: 'DWD',
                  label: '▶ DWD - 细节层 (计算技术指标)',
                },
                {
                  value: 'ADS',
                  label: '▶ ADS - 应用层 (生成聚合数据)',
                },
                {
                  value: 'FACTOR',
                  label: '▶ FACTOR - 因子层 (计算量化因子)',
                },
              ]}
              style={{ width: '100%' }}
            />
          </Col>
          <Col span={4}>
            <Button
              type="primary"
              size="large"
              loading={loading}
              onClick={handleETL}
              block
            >
              执行
            </Button>
          </Col>
        </Row>

        <Collapse
          ghost
          style={{ marginTop: 16 }}
          items={[
            {
              key: 'layers',
              label: '🔹 各层级说明',
              children: (
                <div style={{ color: '#aaa', fontSize: 12, lineHeight: '1.8' }}>
                  <p>
                    <strong style={{ color: '#fff' }}>ODS (Operational Data Store)</strong>
                    <br />
                    &nbsp;&nbsp;从 Tushare API 拉取原始数据：日K、周K、月K、资金流、财务数据、指数、基金等
                  </p>
                  <p>
                    <strong style={{ color: '#fff' }}>DIM (Dimension)</strong>
                    <br />
                    &nbsp;&nbsp;构建维度表：股票信息、板块分类、指数成分、行业分类等
                  </p>
                  <p>
                    <strong style={{ color: '#fff' }}>DWD (Data Warehouse Detail)</strong>
                    <br />
                    &nbsp;&nbsp;数据明细层：计算技术指标、评分、板块资金、涨停分析等
                  </p>
                  <p>
                    <strong style={{ color: '#fff' }}>ADS (Application Data Store)</strong>
                    <br />
                    &nbsp;&nbsp;应用数据层：生成仪表板所需的聚合数据、市场环境识别、候选池筛选等
                  </p>
                  <p>
                    <strong style={{ color: '#fff' }}>FACTOR (因子层)</strong>
                    <br />
                    &nbsp;&nbsp;因子计算层：计算 47 个量化因子（资金面、技术面、基本面、板块面）、因子归因分析、回测信号等
                  </p>
                </div>
              ),
            },
            {
              key: 'flow',
              label: '🔀 数据流程说明',
              children: (
                <div style={{ color: '#aaa', fontSize: 12, lineHeight: '2' }}>
                  <p>
                    <code style={{ background: '#2a2a3a', padding: '2px 8px' }}>
                      ODS → DIM → DWD → ADS → FACTOR
                    </code>
                  </p>
                  <p>
                    • 通常按顺序执行：先 ODS 拉数据 → 再构建 DIM → 计算 DWD → 生成 ADS → 计算 FACTOR
                  </p>
                  <p>• FACTOR 独立执行，无需等待 ADS 完成，可与 ADS 并行</p>
                  <p>• 单独执行某一层级时，需确保上游数据已就位</p>
                  <p>⚠ 所有任务在后台异步执行，请检查日志 logs/ 目录查看进度</p>
                </div>
              ),
            },
          ]}
        />
      </Card>

      <Card title="执行历史" variant="borderless">
        {results.length === 0 ? (
          <Text type="secondary">暂无执行记录</Text>
        ) : (
          <Table
            dataSource={results}
            columns={columns}
            rowKey={(_, i) => `${i}`}
            pagination={false}
            size="small"
          />
        )}
      </Card>
    </div>
  );
}
