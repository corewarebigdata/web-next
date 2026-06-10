"use client";

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import dayjs, { Dayjs } from 'dayjs';
import {
  Alert,
  Button,
  Card,
  Col,
  DatePicker,
  Popconfirm,
  Row,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  DeleteOutlined,
  ImportOutlined,
  PlayCircleOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons';

const { Title, Text } = Typography;

type CountRow = {
  layer: string;
  name: string;
  table: string;
  dateColumn: string;
  count: number;
  exists: boolean;
  error?: string;
};

type LogRow = {
  trade_date: string | null;
  layer: string;
  task_name: string;
  status: string;
  start_time: string;
  end_time: string | null;
  duration_sec: number | null;
  error_message: string | null;
};

type ManualRun = {
  run_id: string;
  status: string;
  start_time: string;
  end_time: string | null;
  duration_sec: number | null;
  error_message: string | null;
};

type Summary = {
  success: boolean;
  date: string;
  counts: CountRow[];
  logs: LogRow[];
  latestManualRun: ManualRun | null;
  error?: string;
};

const fmtCompact = (date: Dayjs) => date.format('YYYYMMDD');

function statusColor(status: string) {
  if (status === 'SUCCESS') return 'green';
  if (status === 'FAILED') return 'red';
  if (status === 'RUNNING') return 'blue';
  if (status === 'SKIPPED') return 'orange';
  return 'default';
}

export default function EtlRerunPage() {
  const [tradeDate, setTradeDate] = useState<Dayjs>(dayjs('2026-06-03'));
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(false);
  const [cleanupLoading, setCleanupLoading] = useState(false);
  const [rerunLoading, setRerunLoading] = useState(false);
  const [oneClickLoading, setOneClickLoading] = useState(false);

  const dateStr = useMemo(() => fmtCompact(tradeDate), [tradeDate]);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/etl-rerun/summary?date=${dateStr}`);
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Query failed');
      setSummary(data);
    } catch (error) {
      message.error(error instanceof Error ? error.message : String(error));
    } finally {
      setLoading(false);
    }
  }, [dateStr]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    if (summary?.latestManualRun?.status !== 'RUNNING') return;
    const timer = window.setInterval(() => void loadSummary(), 5000);
    return () => window.clearInterval(timer);
  }, [loadSummary, summary?.latestManualRun?.status]);

  const cleanup = async () => {
    setCleanupLoading(true);
    try {
      const res = await fetch('/api/etl-rerun/cleanup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: dateStr }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Cleanup failed');
      message.success(`Deleted ${Number(data.deleted || 0).toLocaleString()} rows`);
      await loadSummary();
    } catch (error) {
      message.error(error instanceof Error ? error.message : String(error));
    } finally {
      setCleanupLoading(false);
    }
  };

  const submitRerun = async (cleanupBeforeRun: boolean) => {
    const setBusy = cleanupBeforeRun ? setOneClickLoading : setRerunLoading;
    setBusy(true);
    try {
      const res = await fetch('/api/etl-rerun/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: dateStr, cleanupBeforeRun }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Submit failed');
      message.info(`${cleanupBeforeRun ? 'One-click ETL' : 'Rerun'} submitted: ${data.run_id}`);
      await loadSummary();
    } catch (error) {
      message.error(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };

  const totalRows = summary?.counts.reduce((sum, row) => sum + row.count, 0) ?? 0;
  const odsRows = summary?.counts.filter((r) => r.layer === 'ODS').reduce((sum, row) => sum + row.count, 0) ?? 0;
  const downstreamRows = summary?.counts.filter((r) => r.layer !== 'ODS').reduce((sum, row) => sum + row.count, 0) ?? 0;

  const countColumns: ColumnsType<CountRow> = [
    { title: 'Layer', dataIndex: 'layer', width: 90, render: (v) => <Tag color={v === 'ODS' ? 'blue' : v === 'DWD' ? 'cyan' : 'purple'}>{v}</Tag> },
    { title: 'Task', dataIndex: 'name', width: 160 },
    { title: 'Table', dataIndex: 'table', ellipsis: true },
    { title: 'Date column', dataIndex: 'dateColumn', width: 120 },
    { title: 'Rows', dataIndex: 'count', width: 120, align: 'right', render: (v) => Number(v).toLocaleString() },
    { title: 'State', width: 110, render: (_, row) => row.exists ? <Tag color={row.count > 0 ? 'green' : 'default'}>{row.count > 0 ? 'Loaded' : 'Empty'}</Tag> : <Tag color="red">Error</Tag> },
  ];

  const logColumns: ColumnsType<LogRow> = [
    { title: 'Layer', dataIndex: 'layer', width: 90 },
    { title: 'Task', dataIndex: 'task_name', width: 220, ellipsis: true },
    { title: 'Status', dataIndex: 'status', width: 100, render: (v) => <Tag color={statusColor(v)}>{v}</Tag> },
    { title: 'Start time', dataIndex: 'start_time', width: 190 },
    { title: 'Duration', dataIndex: 'duration_sec', width: 100, render: (v) => v == null ? '-' : `${Number(v).toFixed(1)}s` },
    { title: 'Error', dataIndex: 'error_message', ellipsis: true, render: (v) => v || '-' },
  ];

  return (
    <div style={{ paddingTop: 24, paddingBottom: 32 }}>
      <Title level={3}>ETL Manual Rerun</Title>
      <Text type="secondary" style={{ display: 'block', marginBottom: 18 }}>
        Run one trade date through cleanup, ODS daily import, and DIM/DWD/ADS/FACTOR pipeline.
      </Text>

      <Card variant="borderless" style={{ marginBottom: 16 }}>
        <Row gutter={[16, 16]} align="bottom">
          <Col xs={24} md={6}>
            <Text type="secondary" style={{ display: 'block', marginBottom: 6 }}>Trade date</Text>
            <DatePicker value={tradeDate} onChange={(d) => d && setTradeDate(d)} style={{ width: '100%' }} />
          </Col>
          <Col xs={24} md={18}>
            <Space wrap>
              <Button icon={<SearchOutlined />} loading={loading} onClick={loadSummary}>Refresh</Button>
              <Popconfirm
                title="Delete data for this trade date"
                description={`Delete core ODS/DWD/ADS/FACTOR data for ${dateStr}?`}
                okText="Delete"
                cancelText="Cancel"
                okButtonProps={{ danger: true }}
                onConfirm={cleanup}
              >
                <Button danger icon={<DeleteOutlined />} loading={cleanupLoading}>Delete Before Rerun</Button>
              </Popconfirm>
              <Popconfirm
                title="One-click ETL"
                description={`Delete existing ${dateStr} data, then import ODS and run the downstream pipeline?`}
                okText="Run"
                cancelText="Cancel"
                onConfirm={() => submitRerun(true)}
              >
                <Button type="primary" icon={<ImportOutlined />} loading={oneClickLoading}>One-click ETL</Button>
              </Popconfirm>
              <Button icon={<PlayCircleOutlined />} loading={rerunLoading} onClick={() => submitRerun(false)}>Import/Rerun Only</Button>
            </Space>
          </Col>
        </Row>
      </Card>

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} md={8}><Card variant="borderless"><Statistic title="Total rows" value={totalRows} /></Card></Col>
        <Col xs={24} md={8}><Card variant="borderless"><Statistic title="ODS rows" value={odsRows} /></Card></Col>
        <Col xs={24} md={8}><Card variant="borderless"><Statistic title="Downstream rows" value={downstreamRows} /></Card></Col>
      </Row>

      {summary?.latestManualRun && (
        <Alert
          style={{ marginBottom: 16 }}
          type={summary.latestManualRun.status === 'FAILED' ? 'error' : summary.latestManualRun.status === 'SUCCESS' ? 'success' : 'info'}
          showIcon
          icon={<ReloadOutlined />}
          message={
            <Space wrap>
              <span>Latest manual rerun</span>
              <Tag color={statusColor(summary.latestManualRun.status)}>{summary.latestManualRun.status}</Tag>
              <span>{summary.latestManualRun.run_id}</span>
            </Space>
          }
          description={summary.latestManualRun.error_message || 'One-click ETL deletes old rows first, then imports ODS daily core and runs the downstream pipeline.'}
        />
      )}

      <Card title="Data rows" variant="borderless" style={{ marginBottom: 16 }}>
        <Table rowKey={(row) => `${row.table}-${row.dateColumn}`} columns={countColumns} dataSource={summary?.counts ?? []} loading={loading} pagination={false} size="small" />
      </Card>

      <Card title="Schedule logs" variant="borderless">
        <Table rowKey={(row, index) => `${row.start_time}-${row.task_name}-${index}`} columns={logColumns} dataSource={summary?.logs ?? []} loading={loading} pagination={{ pageSize: 12 }} size="small" />
      </Card>
    </div>
  );
}
