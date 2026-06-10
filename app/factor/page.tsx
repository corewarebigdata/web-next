'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  Typography,
  Card,
  Row,
  Col,
  Table,
  Button,
  Select,
  DatePicker,
  Tag,
  Spin,
  message,
  Alert,
  Space,
  Divider,
  Badge,
} from 'antd';
import {
  PlayCircleOutlined,
  ReloadOutlined,
  CheckCircleOutlined,
  WarningOutlined,
  CloseCircleOutlined,
  DatabaseOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import type { ColumnsType } from 'antd/es/table';

const { Title, Text, Paragraph } = Typography;

interface FactorTableInfo {
  id: string;
  name: string;
  desc: string;
  latest_date: string;
  row_count: number;
  status: 'ok' | 'warning' | 'error';
}

interface LogEntry {
  time: string;
  type: 'info' | 'success' | 'error';
  message: string;
}

const FACTOR_TASKS = [
  { value: 'factor_raw', label: '基础因子 (ads_factor_raw_daily)', desc: '价量/技术指标 EMA/MACD/RSI/KDJ' },
  { value: 'factor_stock', label: '个股因子 (ads_factor_stock_daily)', desc: 'A1-A4, B1-B4 因子' },
  { value: 'factor_sector', label: '板块因子 (ads_factor_sector_daily)', desc: 'C1-C5 板块因子' },
  { value: 'market_env', label: '市场环境 (ads_market_env)', desc: '市场状态机 TREND/RANGE/RISK', warning: '全量重建，耗时较长' },
];

const STATUS_CONFIG = {
  ok: { color: '#52c41a', icon: <CheckCircleOutlined />, text: '正常' },
  warning: { color: '#faad14', icon: <WarningOutlined />, text: '滞后' },
  error: { color: '#ff4d4f', icon: <CloseCircleOutlined />, text: '异常' },
};

const TABLE_COLUMNS: ColumnsType<FactorTableInfo> = [
  {
    title: '状态',
    dataIndex: 'status',
    key: 'status',
    width: 80,
    render: (status: 'ok' | 'warning' | 'error') => {
      const config = STATUS_CONFIG[status];
      return (
        <Badge color={config.color} text={config.text} />
      );
    },
  },
  {
    title: '因子类型',
    dataIndex: 'desc',
    key: 'desc',
    width: 200,
  },
  {
    title: '表名',
    dataIndex: 'name',
    key: 'name',
    width: 250,
    render: (name: string) => (
      <Text code style={{ fontSize: 12 }}>{name}</Text>
    ),
  },
  {
    title: '最新日期',
    dataIndex: 'latest_date',
    key: 'latest_date',
    width: 120,
    render: (date: string) => date || 'N/A',
  },
  {
    title: '数据行数',
    dataIndex: 'row_count',
    key: 'row_count',
    width: 120,
    render: (count: number) => {
      if (count >= 1000000) return `${(count / 1000000).toFixed(1)}M`;
      if (count >= 1000) return `${(count / 1000).toFixed(0)}K`;
      return count.toString();
    },
  },
];

export default function FactorPage() {
  const [loading, setLoading] = useState(true);
  const [tables, setTables] = useState<FactorTableInfo[]>([]);
  const [selectedTask, setSelectedTask] = useState<string>('factor_stock');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [executing, setExecuting] = useState(false);
  const [logs, setLogs] = useState<LogEntry[]>([]);

  const fetchTables = useCallback(async () => {
    try {
      const res = await fetch('/api/factor/list');
      const data = await res.json();
      if (data.tables) {
        setTables(data.tables);
      }
    } catch (e) {
      addLog('error', `获取因子表状态失败: ${e}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTables();
  }, [fetchTables]);

  const addLog = (type: 'info' | 'success' | 'error', message: string) => {
    const time = dayjs().format('HH:mm:ss');
    setLogs((prev) => [...prev.slice(-19), { time, type, message }]);
  };

  const handleExecute = async () => {
    if (!selectedTask) {
      message.warning('请选择要计算的因子类型');
      return;
    }

    setExecuting(true);
    addLog('info', `开始提交因子计算任务: ${selectedTask}${selectedDate ? `, 日期: ${selectedDate}` : ', 全量'}`);

    try {
      const res = await fetch('/api/factor/calculate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          task: selectedTask,
          date: selectedDate,
        }),
      });
      const data = await res.json();

      if (data.success) {
        addLog('success', `任务已提交: ${data.message}, PID: ${data.pid}`);
        message.success(data.message);
      } else {
        addLog('error', `任务提交失败: ${data.error}`);
        message.error(data.error);
      }
    } catch (e) {
      addLog('error', `执行失败: ${e}`);
      message.error(`执行失败: ${e}`);
    } finally {
      setExecuting(false);
    }
  };

  const handleRefresh = () => {
    setLoading(true);
    fetchTables();
    addLog('info', '已刷新因子表状态');
  };

  const selectedTaskInfo = FACTOR_TASKS.find((t) => t.value === selectedTask);

  return (
    <div style={{ padding: 0 }}>
      {/* 页面标题 */}
      <div style={{ marginBottom: 16 }}>
        <Title level={4} style={{ marginBottom: 4 }}>
          <DatabaseOutlined style={{ marginRight: 8 }} />
          因子计算管理
        </Title>
        <Text type="secondary">
          管理因子层数据计算，支持基础因子、个股因子、板块因子、市场环境的增量计算
        </Text>
      </div>

      {/* 因子表状态卡片 */}
      <Card
        title="因子表状态"
        variant="borderless"
        extra={
          <Button icon={<ReloadOutlined />} onClick={handleRefresh} size="small">
            刷新
          </Button>
        }
        style={{ marginBottom: 16 }}
      >
        {loading ? (
          <Spin size="large" style={{ display: 'block', textAlign: 'center', padding: 40 }} />
        ) : (
          <Table
            dataSource={tables}
            columns={TABLE_COLUMNS}
            rowKey="id"
            pagination={false}
            size="small"
            rowClassName={(record) =>
              record.status === 'error' ? 'table-row-error' : ''
            }
          />
        )}
      </Card>

      {/* 计算触发区 */}
      <Card title="触发计算" variant="borderless" style={{ marginBottom: 16 }}>
        <Row gutter={16} align="middle">
          <Col span={8}>
            <Space direction="vertical" size="small" style={{ width: '100%' }}>
              <Text type="secondary">因子类型</Text>
              <Select
                value={selectedTask}
                onChange={setSelectedTask}
                style={{ width: '100%' }}
                options={FACTOR_TASKS.map((t) => ({
                  value: t.value,
                  label: t.label,
                }))}
              />
              {selectedTaskInfo?.desc && (
                <Text type="secondary" style={{ fontSize: 11 }}>
                  {selectedTaskInfo.desc}
                </Text>
              )}
              {selectedTaskInfo?.warning && (
                <Alert
                  message={selectedTaskInfo.warning}
                  type="warning"
                  showIcon
                  style={{ padding: '4px 8px', fontSize: 11 }}
                />
              )}
            </Space>
          </Col>
          <Col span={6}>
            <Space direction="vertical" size="small" style={{ width: '100%' }}>
              <Text type="secondary">计算日期（可选）</Text>
              <DatePicker
                style={{ width: '100%' }}
                onChange={(date) => setSelectedDate(date ? date.format('YYYY-MM-DD') : '')}
                placeholder="留空则全量计算"
                disabledDate={(current) => current && current > dayjs().endOf('day')}
              />
            </Space>
          </Col>
          <Col>
            <Space>
              <Button
                type="primary"
                icon={<PlayCircleOutlined />}
                onClick={handleExecute}
                loading={executing}
                disabled={!selectedTask}
              >
                执行计算
              </Button>
            </Space>
          </Col>
        </Row>

        <Divider style={{ margin: '16px 0' }} />

        {/* 计算日志 */}
        <div>
          <Text type="secondary" style={{ marginBottom: 8, display: 'block' }}>
            执行日志
          </Text>
          <div
            style={{
              background: '#1a1a2e',
              border: '1px solid #333',
              borderRadius: 6,
              padding: 12,
              height: 180,
              overflowY: 'auto',
              fontFamily: 'Monaco, Consolas, monospace',
              fontSize: 12,
            }}
          >
            {logs.length === 0 ? (
              <Text type="secondary">暂无日志...</Text>
            ) : (
              logs.map((log, idx) => (
                <div key={idx} style={{ marginBottom: 4 }}>
                  <Text type="secondary" style={{ marginRight: 8 }}>
                    [{log.time}]
                  </Text>
                  <Text
                    style={{
                      color:
                        log.type === 'success'
                          ? '#52c41a'
                          : log.type === 'error'
                          ? '#ff4d4f'
                          : '#888',
                    }}
                  >
                    {log.message}
                  </Text>
                </div>
              ))
            )}
          </div>
        </div>
      </Card>

      {/* 因子说明 */}
      <Card title="因子说明" variant="borderless">
        <Row gutter={[16, 16]}>
          <Col span={12}>
            <Card size="small" title="基础因子 ads_factor_raw_daily" style={{ background: '#1a1a2e' }}>
              <Text type="secondary" style={{ fontSize: 12 }}>
                包含价量因子（涨跌幅、振幅、换手率）、技术指标（MA、MACD、RSI、KDJ、BOLL、OBV）、资金流向（MFI、RFI）等原始指标。
                数据源来自 dwd_stock_quote_daily 和 dwd_moneyflow_daily。
              </Text>
            </Card>
          </Col>
          <Col span={12}>
            <Card size="small" title="个股因子 ads_factor_stock_daily" style={{ background: '#1a1a2e' }}>
              <Text type="secondary" style={{ fontSize: 12 }}>
                A系列资金因子（A1 MFI百分比、A2 RFI百分比、A3 主力持续流入、A4 量价背离）和B系列动量因子（B1 20日动量、B2 均线多头、B3 相对强度、B4 涨停累计）。
                数据源为 dwd_* 三张表。
              </Text>
            </Card>
          </Col>
          <Col span={12}>
            <Card size="small" title="板块因子 ads_factor_sector_daily" style={{ background: '#1a1a2e' }}>
              <Text type="secondary" style={{ fontSize: 12 }}>
                C系列板块因子（C1 板块资金流强度、C2 板块换手率强度、C3 板块涨幅扩散度、C4 板块动量因子、C5 领涨股强度）。
                基于 ads_factor_stock_daily 和 dwd_sector_member_daily 计算。
              </Text>
            </Card>
          </Col>
          <Col span={12}>
            <Card size="small" title="市场环境 ads_market_env" style={{ background: '#1a1a2e' }}>
              <Text type="secondary" style={{ fontSize: 12 }}>
                基于 F01-F14 共14个市场特征（上涨股比例、涨停/跌停数、成交额、MFI、板块轮动等），通过状态机输出 TREND/RANGE/RISK 三态分类。
                含2日滞后保护机制，防止频繁切换。
              </Text>
            </Card>
          </Col>
        </Row>
      </Card>
    </div>
  );
}
