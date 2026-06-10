'use client';

import React, { useState } from 'react';
import {
  Typography,
  Card,
  Select,
  DatePicker,
  Button,
  Radio,
  Space,
  message,
  Descriptions,
  Tag,
  Collapse,
  Row,
  Col,
  Spin,
} from 'antd';
import {
  DeleteOutlined,
  ImportOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import { ODS_TABLES } from '@/lib/constants';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;

/* ODS 表选项 */
const tableOptions = Object.entries(ODS_TABLES).map(([key, val]) => ({
  value: key,
  label: `${key} (${val.replace('indicators.', '')})`,
}));

/* 日期格式化工具 */
const fmt = (d: Dayjs) => d.format('YYYYMMDD');
const fmtDash = (d: Dayjs) => d.format('YYYY-MM-DD');

export default function DataPage() {
  const [operation, setOperation] = useState<'delete' | 'import' | 'count'>('delete');

  return (
    <div>
      <Title level={3}>数据管理工具</Title>
      <Text type="secondary" style={{ display: 'block', marginBottom: 20 }}>
        清空和重新导入 ODS 表数据，支持删除指定日期或日期范围的数据
      </Text>

      <Radio.Group
        value={operation}
        onChange={(e) => setOperation(e.target.value)}
        optionType="button"
        buttonStyle="solid"
        size="large"
        style={{ marginBottom: 24 }}
      >
        <Radio.Button value="delete"><DeleteOutlined /> 删除数据</Radio.Button>
        <Radio.Button value="import"><ImportOutlined /> 导入数据</Radio.Button>
        <Radio.Button value="count"><SearchOutlined /> 查询数据量</Radio.Button>
      </Radio.Group>

      {operation === 'delete' && <DeletePanel />}
      {operation === 'import' && <ImportPanel />}
      {operation === 'count' && <CountPanel />}
    </div>
  );
}

/* ================================================================
 * 删除数据面板
 * ================================================================ */
function DeletePanel() {
  const [table, setTable] = useState('daily');
  const [deleteType, setDeleteType] = useState<'single' | 'range'>('single');
  const [singleDate, setSingleDate] = useState<Dayjs>(dayjs().subtract(1, 'day'));
  const [rangeDate, setRangeDate] = useState<[Dayjs, Dayjs]>([
    dayjs().subtract(7, 'day'),
    dayjs().subtract(1, 'day'),
  ]);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);

  const handleDelete = async () => {
    setLoading(true);
    setResult(null);
    try {
      const body =
        deleteType === 'single'
          ? { table, start_date: fmt(singleDate) }
          : { table, start_date: fmt(rangeDate[0]), end_date: fmt(rangeDate[1]) };

      const res = await fetch('/api/data/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (data.success) {
        setResult({ success: true, message: `成功删除 ${data.deleted?.toLocaleString() ?? 0} 条记录` });
        message.success('删除成功');
      } else {
        setResult({ success: false, message: data.error || '删除失败' });
        message.error('删除失败');
      }
    } catch (e) {
      setResult({ success: false, message: String(e) });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card title="删除数据" variant="borderless">
      <Row gutter={16} align="middle">
        <Col span={8}>
          <Text type="secondary" style={{ display: 'block', marginBottom: 4 }}>选择表</Text>
          <Select
            value={table}
            onChange={setTable}
            options={tableOptions}
            style={{ width: '100%' }}
            showSearch
          />
        </Col>
        <Col span={8}>
          <Text type="secondary" style={{ display: 'block', marginBottom: 4 }}>删除类型</Text>
          <Radio.Group value={deleteType} onChange={(e) => setDeleteType(e.target.value)}>
            <Radio value="single">单个日期</Radio>
            <Radio value="range">日期范围</Radio>
          </Radio.Group>
        </Col>
      </Row>

      <div style={{ marginTop: 20 }}>
        {deleteType === 'single' ? (
          <Row gutter={16} align="bottom">
            <Col span={8}>
              <Text type="secondary" style={{ display: 'block', marginBottom: 4 }}>选择要删除的日期</Text>
              <DatePicker
                value={singleDate}
                onChange={(d) => d && setSingleDate(d)}
                style={{ width: '100%' }}
              />
            </Col>
            <Col span={4}>
              <Button
                danger
                type="primary"
                icon={<DeleteOutlined />}
                loading={loading}
                onClick={handleDelete}
                block
              >
                删除
              </Button>
            </Col>
          </Row>
        ) : (
          <Row gutter={16} align="bottom">
            <Col span={10}>
              <Text type="secondary" style={{ display: 'block', marginBottom: 4 }}>日期范围</Text>
              <RangePicker
                value={rangeDate}
                onChange={(d) => d && d[0] && d[1] && setRangeDate([d[0], d[1]])}
                style={{ width: '100%' }}
              />
            </Col>
            <Col span={4}>
              <Button
                danger
                type="primary"
                icon={<DeleteOutlined />}
                loading={loading}
                onClick={handleDelete}
                block
              >
                删除范围
              </Button>
            </Col>
          </Row>
        )}
      </div>

      {result && (
        <div style={{ marginTop: 16 }}>
          <Tag color={result.success ? 'green' : 'red'} style={{ padding: '6px 12px', fontSize: 13 }}>
            {result.message}
          </Tag>
        </div>
      )}

      <Collapse
        ghost
        style={{ marginTop: 16 }}
        items={[{
          key: 'help',
          label: '使用说明',
          children: (
            <div style={{ color: '#aaa', fontSize: 12 }}>
              <p>1. <strong>选择表</strong> — 从 15 个 ODS 表中选择要清空的表</p>
              <p>2. <strong>选择类型</strong> — 单个日期或日期范围</p>
              <p>3. <strong>设置日期</strong> — 指定要删除的日期（注意：删除不可恢复）</p>
              <p>4. <strong>点击删除</strong> — 系统显示删除行数和操作结果</p>
            </div>
          ),
        }]}
      />
    </Card>
  );
}

/* ================================================================
 * 导入数据面板
 * ================================================================ */
function ImportPanel() {
  const [skill, setSkill] = useState('daily');
  const [tradeDate, setTradeDate] = useState<Dayjs>(dayjs().subtract(1, 'day'));
  const [loading, setLoading] = useState(false);
  const [steps, setSteps] = useState<{ text: string; type: 'info' | 'success' | 'error' }[]>([]);

  const doImport = async (swap: boolean) => {
    setLoading(true);
    setSteps([]);
    const dateStr = fmtDash(tradeDate);
    const dateFmt = fmt(tradeDate);

    try {
      if (swap) {
        /* 第1步：删除旧数据 */
        setSteps((s) => [...s, { text: '第1步：删除旧数据...', type: 'info' }]);
        const delRes = await fetch('/api/data/delete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ table: skill, start_date: dateFmt }),
        });
        const delData = await delRes.json();
        if (delData.success) {
          setSteps((s) => [...s, { text: `删除完成，共 ${delData.deleted?.toLocaleString() ?? 0} 条`, type: 'success' }]);
        } else {
          setSteps((s) => [...s, { text: `删除失败: ${delData.error}`, type: 'error' }]);
          return;
        }
      }

      /* 导入 */
      setSteps((s) => [...s, { text: swap ? '第2步：导入新数据...' : '导入中...', type: 'info' }]);
      const impRes = await fetch('/api/data/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ skill_name: skill, trade_date: dateStr }),
      });
      const impData = await impRes.json();
      if (impData.success) {
        setSteps((s) => [...s, { text: '导入完成', type: 'success' }]);
        message.success('导入成功');
      } else {
        setSteps((s) => [...s, { text: `导入失败: ${impData.error}`, type: 'error' }]);
        message.error('导入失败');
      }
    } catch (e) {
      setSteps((s) => [...s, { text: String(e), type: 'error' }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card title="导入数据" variant="borderless">
      <Row gutter={16} align="bottom">
        <Col span={8}>
          <Text type="secondary" style={{ display: 'block', marginBottom: 4 }}>选择要导入的数据源</Text>
          <Select
            value={skill}
            onChange={setSkill}
            options={tableOptions}
            style={{ width: '100%' }}
            showSearch
          />
        </Col>
        <Col span={6}>
          <Text type="secondary" style={{ display: 'block', marginBottom: 4 }}>选择交易日期</Text>
          <DatePicker
            value={tradeDate}
            onChange={(d) => d && setTradeDate(d)}
            style={{ width: '100%' }}
          />
        </Col>
      </Row>

      <Row gutter={16} style={{ marginTop: 20 }}>
        <Col span={6}>
          <Button
            type="primary"
            icon={<ImportOutlined />}
            loading={loading}
            onClick={() => doImport(true)}
            block
          >
            先删除后导入
          </Button>
        </Col>
        <Col span={6}>
          <Button
            icon={<ImportOutlined />}
            loading={loading}
            onClick={() => doImport(false)}
            block
          >
            仅导入（不删除）
          </Button>
        </Col>
      </Row>

      {steps.length > 0 && (
        <div style={{ marginTop: 16 }}>
          {steps.map((s, i) => (
            <div key={i} style={{ marginBottom: 4 }}>
              <Tag color={s.type === 'success' ? 'green' : s.type === 'error' ? 'red' : 'blue'}>
                {s.text}
              </Tag>
            </div>
          ))}
        </div>
      )}

      <Collapse
        ghost
        style={{ marginTop: 16 }}
        items={[{
          key: 'help',
          label: '使用说明',
          children: (
            <div style={{ color: '#aaa', fontSize: 12 }}>
              <p>1. <strong>选择数据源</strong> — 选择要导入的 skill 名称</p>
              <p>2. <strong>选择日期</strong> — 指定交易日期</p>
              <p>3. <strong>选择导入方式</strong>：</p>
              <p style={{ paddingLeft: 16 }}>• <strong>先删除后导入</strong>（推荐）：先清空旧数据，再从 Tushare 重新导入</p>
              <p style={{ paddingLeft: 16 }}>• <strong>仅导入</strong>：直接导入新数据（如果旧数据存在会发生重复）</p>
            </div>
          ),
        }]}
      />
    </Card>
  );
}

/* ================================================================
 * 查询数据量面板
 * ================================================================ */
function CountPanel() {
  const [table, setTable] = useState('daily');
  const [queryDate, setQueryDate] = useState<Dayjs>(dayjs().subtract(1, 'day'));
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ count: number; tableName: string; date: string } | null>(null);

  const handleQuery = async () => {
    setLoading(true);
    setResult(null);
    try {
      const dateStr = fmt(queryDate);
      const res = await fetch(`/api/data/count?table=${table}&date=${dateStr}`);
      const data = await res.json();
      setResult({
        count: data.count ?? 0,
        tableName: ODS_TABLES[table],
        date: fmtDash(queryDate),
      });
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card title="查询数据量" variant="borderless">
      <Row gutter={16} align="bottom">
        <Col span={8}>
          <Text type="secondary" style={{ display: 'block', marginBottom: 4 }}>选择表</Text>
          <Select
            value={table}
            onChange={setTable}
            options={tableOptions}
            style={{ width: '100%' }}
            showSearch
          />
        </Col>
        <Col span={6}>
          <Text type="secondary" style={{ display: 'block', marginBottom: 4 }}>选择日期</Text>
          <DatePicker
            value={queryDate}
            onChange={(d) => d && setQueryDate(d)}
            style={{ width: '100%' }}
          />
        </Col>
        <Col span={4}>
          <Button
            type="primary"
            icon={<SearchOutlined />}
            loading={loading}
            onClick={handleQuery}
            block
          >
            查询
          </Button>
        </Col>
      </Row>

      {loading && <Spin style={{ marginTop: 20 }} />}

      {result && (
        <Descriptions
          bordered
          column={1}
          size="small"
          style={{ marginTop: 20, maxWidth: 500 }}
        >
          <Descriptions.Item label="表">{result.tableName}</Descriptions.Item>
          <Descriptions.Item label="日期">{result.date}</Descriptions.Item>
          <Descriptions.Item label="数据量">
            <span style={{ fontSize: 16, fontWeight: 600 }}>
              {result.count.toLocaleString()} 条记录
            </span>
            {result.count === 0 ? (
              <Tag color="orange" style={{ marginLeft: 8 }}>该日期没有数据</Tag>
            ) : (
              <Tag color="green" style={{ marginLeft: 8 }}>数据存在</Tag>
            )}
          </Descriptions.Item>
        </Descriptions>
      )}

      <Collapse
        ghost
        style={{ marginTop: 16 }}
        items={[{
          key: 'help',
          label: '使用说明',
          children: (
            <div style={{ color: '#aaa', fontSize: 12 }}>
              <p>1. <strong>选择表</strong> — 选择要查询的 ODS 表</p>
              <p>2. <strong>选择日期</strong> — 指定要检查的交易日期</p>
              <p>3. <strong>点击查询</strong> — 显示该日期的数据行数</p>
            </div>
          ),
        }]}
      />
    </Card>
  );
}
