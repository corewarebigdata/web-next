'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Card,
  Col,
  DatePicker,
  Divider,
  Progress,
  Radio,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  ApartmentOutlined,
  FundProjectionScreenOutlined,
  LineChartOutlined,
  RiseOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';

const { Text, Title } = Typography;

type SignalType = 'STRONG_CONFIRM' | 'TOP_DIVERGENCE' | 'BOTTOM_REPAIR' | 'WEAK_CONFIRM' | 'MIXED';
type WindowKey = '3d' | '5d' | '20d';

interface StockEcho {
  code: string;
  name: string;
  pctChg5d: number;
  amount: number;
  netInflow: number;
  role: string;
  contribution: number;
}

interface ThemeRow {
  key: string;
  fundGroup: string;
  sectorGroup: string;
  fundCount: number;
  navDate: string;
  fundRet3d: number;
  fundRet5d: number;
  fundRet20d: number;
  fundUpRatio: number;
  fundNewHighRatio: number;
  fundNewLowRatio: number;
  fundStrength: number;
  sectorRet3d: number;
  sectorRet5d: number;
  sectorRet20d: number;
  sectorMoneyflow5d: number;
  sectorUpRatio: number;
  sectorStrength: number;
  consistencyScore: number;
  signalType: SignalType;
  signalReason: string;
  fundTrend: number[];
  sectorTrend: number[];
  moneyTrend: number[];
  leaders: StockEcho[];
}

interface FreshnessSummary {
  max_nav_date: string;
  max_ann_date: string | null;
  days_since_nav: number;
  rows: number;
  funds: number;
}

interface FreshnessResponse {
  summary: FreshnessSummary | null;
  recent: Array<{
    nav_date: string;
    rows: number;
    funds: number;
  }>;
}

const signalMeta: Record<SignalType, { label: string; color: string; text: string }> = {
  STRONG_CONFIRM: { label: '强一致', color: 'red', text: '基金净值、板块价格、资金流入和个股扩散同步走强。' },
  TOP_DIVERGENCE: { label: '顶部背离', color: 'orange', text: '板块仍强，但基金净值和扩散度没有同步确认。' },
  BOTTOM_REPAIR: { label: '底部修复', color: 'blue', text: '板块仍弱，但基金净值和扩散度开始边际修复。' },
  WEAK_CONFIRM: { label: '弱一致', color: 'green', text: '基金净值、板块价格、资金流向和个股扩散同步走弱。' },
  MIXED: { label: '分化观察', color: 'default', text: '快变量和慢变量尚未形成稳定一致性。' },
};

const themes: ThemeRow[] = [
  {
    key: 'semi',
    fundGroup: '半导体主题',
    sectorGroup: '半导体 / 芯片',
    fundCount: 186,
    navDate: '2026-05-20',
    fundRet3d: 3.6,
    fundRet5d: 4.8,
    fundRet20d: 9.2,
    fundUpRatio: 78,
    fundNewHighRatio: 31,
    fundNewLowRatio: 2,
    fundStrength: 82,
    sectorRet3d: 7.6,
    sectorRet5d: 11.3,
    sectorRet20d: 18.7,
    sectorMoneyflow5d: 86.4,
    sectorUpRatio: 74,
    sectorStrength: 91,
    consistencyScore: 86,
    signalType: 'STRONG_CONFIRM',
    signalReason: '基金净值跟随板块上行，资金持续净流入，个股上涨扩散保持高位。',
    fundTrend: [-0.8, -0.2, 0.3, 1.2, 2.1, 3.0, 3.8, 4.8],
    sectorTrend: [-1.2, -0.4, 0.8, 2.6, 4.8, 7.1, 9.6, 11.3],
    moneyTrend: [-3.1, 8.4, 12.6, 18.2, 21.7, 30.5, 39.6, 48.1],
    leaders: [
      { code: '688256.SH', name: '寒武纪', pctChg5d: 18.6, amount: 86.4, netInflow: 8.7, role: '龙头新高', contribution: 0.48 },
      { code: '688981.SH', name: '中芯国际', pctChg5d: 11.2, amount: 124.2, netInflow: 6.4, role: '权重确认', contribution: 0.42 },
      { code: '002371.SZ', name: '北方华创', pctChg5d: 13.8, amount: 72.1, netInflow: 5.8, role: '资金流入', contribution: 0.36 },
    ],
  },
  {
    key: 'ai',
    fundGroup: 'AI算力',
    sectorGroup: 'AI应用 / 算力',
    fundCount: 132,
    navDate: '2026-05-20',
    fundRet3d: 0.6,
    fundRet5d: 1.2,
    fundRet20d: 6.4,
    fundUpRatio: 49,
    fundNewHighRatio: 11,
    fundNewLowRatio: 5,
    fundStrength: 38,
    sectorRet3d: 3.8,
    sectorRet5d: 5.4,
    sectorRet20d: 15.1,
    sectorMoneyflow5d: -6.8,
    sectorUpRatio: 46,
    sectorStrength: 84,
    consistencyScore: 48,
    signalType: 'TOP_DIVERGENCE',
    signalReason: '板块价格仍强，但主题基金收益明显落后，资金强度转负且上涨家数回落。',
    fundTrend: [-0.4, 0.2, 0.8, 1.4, 1.6, 1.5, 1.4, 1.2],
    sectorTrend: [0.1, 1.6, 3.0, 4.4, 5.8, 6.2, 5.9, 5.4],
    moneyTrend: [12.1, 10.4, 8.8, 4.2, 1.1, -2.8, -5.1, -6.8],
    leaders: [
      { code: '300308.SZ', name: '中际旭创', pctChg5d: 9.7, amount: 78.4, netInflow: 1.2, role: '少数拉动', contribution: 0.52 },
      { code: '603019.SH', name: '中科曙光', pctChg5d: 6.1, amount: 55.2, netInflow: -0.8, role: '资金背离', contribution: 0.22 },
      { code: '002230.SZ', name: '科大讯飞', pctChg5d: -2.8, amount: 39.8, netInflow: -2.1, role: '拖累扩散', contribution: -0.19 },
    ],
  },
  {
    key: 'medical',
    fundGroup: '医药主题',
    sectorGroup: '创新药 / 医疗器械',
    fundCount: 214,
    navDate: '2026-05-20',
    fundRet3d: 0.4,
    fundRet5d: 0.6,
    fundRet20d: -3.1,
    fundUpRatio: 58,
    fundNewHighRatio: 6,
    fundNewLowRatio: 12,
    fundStrength: 61,
    sectorRet3d: -1.1,
    sectorRet5d: -2.1,
    sectorRet20d: -8.4,
    sectorMoneyflow5d: -4.2,
    sectorUpRatio: 52,
    sectorStrength: 39,
    consistencyScore: 63,
    signalType: 'BOTTOM_REPAIR',
    signalReason: '板块仍在低位，但基金上涨比例回升，新低比例下降，资金流出收窄。',
    fundTrend: [-3.8, -3.4, -2.9, -2.4, -1.5, -0.6, 0.1, 0.6],
    sectorTrend: [-6.2, -5.8, -5.4, -4.7, -3.9, -3.2, -2.6, -2.1],
    moneyTrend: [-18.1, -16.4, -12.8, -10.2, -8.7, -6.3, -5.1, -4.2],
    leaders: [
      { code: '300760.SZ', name: '迈瑞医疗', pctChg5d: 2.4, amount: 31.5, netInflow: 1.8, role: '止跌修复', contribution: 0.28 },
      { code: '600276.SH', name: '恒瑞医药', pctChg5d: 1.9, amount: 42.6, netInflow: 1.1, role: '权重承接', contribution: 0.24 },
      { code: '688235.SH', name: '百济神州', pctChg5d: 4.6, amount: 22.9, netInflow: 0.9, role: '弹性修复', contribution: 0.18 },
    ],
  },
  {
    key: 'realestate',
    fundGroup: '金融地产',
    sectorGroup: '房地产 / 银行',
    fundCount: 98,
    navDate: '2026-05-20',
    fundRet3d: -2.4,
    fundRet5d: -3.8,
    fundRet20d: -7.2,
    fundUpRatio: 19,
    fundNewHighRatio: 2,
    fundNewLowRatio: 38,
    fundStrength: 22,
    sectorRet3d: -6.8,
    sectorRet5d: -9.1,
    sectorRet20d: -13.4,
    sectorMoneyflow5d: -45.6,
    sectorUpRatio: 24,
    sectorStrength: 18,
    consistencyScore: 21,
    signalType: 'WEAK_CONFIRM',
    signalReason: '基金净值、板块价格、资金流向和个股扩散同步走弱，尚未出现底部修复。',
    fundTrend: [0.4, -0.2, -0.8, -1.5, -2.2, -2.9, -3.4, -3.8],
    sectorTrend: [-0.6, -1.8, -3.2, -4.9, -6.1, -7.4, -8.3, -9.1],
    moneyTrend: [-5.2, -9.4, -14.8, -21.6, -28.3, -34.1, -40.2, -45.6],
    leaders: [
      { code: '000002.SZ', name: '万科A', pctChg5d: -9.4, amount: 38.1, netInflow: -4.3, role: '拖累板块', contribution: -0.41 },
      { code: '600048.SH', name: '保利发展', pctChg5d: -7.1, amount: 29.7, netInflow: -2.6, role: '资金流出', contribution: -0.28 },
      { code: '601398.SH', name: '工商银行', pctChg5d: -2.2, amount: 51.4, netInflow: -1.8, role: '防御转弱', contribution: -0.16 },
    ],
  },
  {
    key: 'robot',
    fundGroup: '机器人',
    sectorGroup: '机器人 / 工业母机',
    fundCount: 74,
    navDate: '2026-05-20',
    fundRet3d: 2.7,
    fundRet5d: 3.9,
    fundRet20d: 8.1,
    fundUpRatio: 72,
    fundNewHighRatio: 22,
    fundNewLowRatio: 3,
    fundStrength: 76,
    sectorRet3d: 6.3,
    sectorRet5d: 9.5,
    sectorRet20d: 16.2,
    sectorMoneyflow5d: 41.8,
    sectorUpRatio: 68,
    sectorStrength: 82,
    consistencyScore: 81,
    signalType: 'STRONG_CONFIRM',
    signalReason: '主题基金净值和板块价格同步走强，资金流入未出现明显衰减。',
    fundTrend: [-0.6, -0.1, 0.4, 1.1, 1.9, 2.8, 3.3, 3.9],
    sectorTrend: [-0.9, 0.3, 1.6, 3.1, 4.8, 6.5, 8.0, 9.5],
    moneyTrend: [1.4, 4.6, 8.8, 13.2, 18.4, 24.1, 32.5, 41.8],
    leaders: [
      { code: '300124.SZ', name: '汇川技术', pctChg5d: 8.8, amount: 58.8, netInflow: 4.2, role: '权重确认', contribution: 0.34 },
      { code: '002031.SZ', name: '巨轮智能', pctChg5d: 21.4, amount: 36.5, netInflow: 2.9, role: '弹性龙头', contribution: 0.31 },
      { code: '688017.SH', name: '绿的谐波', pctChg5d: 13.1, amount: 25.7, netInflow: 2.1, role: '放量上涨', contribution: 0.27 },
    ],
  },
];

const fmtPct = (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(1)}%`;
const fmtMoney = (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(1)}亿`;
const upDownColor = (v: number) => (v > 0 ? '#ef4444' : v < 0 ? '#22c55e' : '#9ca3af');

function valueByWindow(row: ThemeRow, windowKey: WindowKey, side: 'fund' | 'sector') {
  if (side === 'fund') {
    if (windowKey === '3d') return row.fundRet3d;
    if (windowKey === '5d') return row.fundRet5d;
    return row.fundRet20d;
  }
  if (windowKey === '3d') return row.sectorRet3d;
  if (windowKey === '5d') return row.sectorRet5d;
  return row.sectorRet20d;
}

export default function FundConsistencyPage() {
  const [selectedKey, setSelectedKey] = useState(themes[0].key);
  const [signalFilter, setSignalFilter] = useState<'ALL' | SignalType>('ALL');
  const [windowKey, setWindowKey] = useState<WindowKey>('5d');
  const [freshness, setFreshness] = useState<FreshnessResponse | null>(null);
  const selected = themes.find((item) => item.key === selectedKey) ?? themes[0];

  useEffect(() => {
    fetch('/api/fund-consistency/freshness')
      .then((response) => response.json())
      .then((data: FreshnessResponse) => setFreshness(data))
      .catch(() => setFreshness(null));
  }, []);

  const filteredThemes = useMemo(
    () => themes.filter((item) => signalFilter === 'ALL' || item.signalType === signalFilter),
    [signalFilter],
  );

  const matrixOption = useMemo(() => ({
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'item',
      formatter: (p: { data: [number, number, number, string, SignalType] }) => {
        const [x, y, size, name, signal] = p.data;
        return `${name}<br/>板块强度：${x}<br/>基金强度：${y}<br/>基金数：${size}<br/>信号：${signalMeta[signal].label}`;
      },
    },
    grid: { left: 48, right: 26, top: 30, bottom: 46 },
    xAxis: {
      min: 0,
      max: 100,
      name: '板块强弱',
      nameTextStyle: { color: '#8c8c8c' },
      axisLabel: { color: '#8c8c8c' },
      splitLine: { lineStyle: { color: '#2a2a35' } },
    },
    yAxis: {
      min: 0,
      max: 100,
      name: '基金净值强弱',
      nameTextStyle: { color: '#8c8c8c' },
      axisLabel: { color: '#8c8c8c' },
      splitLine: { lineStyle: { color: '#2a2a35' } },
    },
    graphic: [
      { type: 'text', left: '72%', top: '14%', style: { text: '强一致', fill: '#ef4444', font: '700 14px sans-serif' } },
      { type: 'text', left: '72%', top: '78%', style: { text: '顶部背离', fill: '#f59e0b', font: '700 14px sans-serif' } },
      { type: 'text', left: '16%', top: '14%', style: { text: '底部修复', fill: '#38bdf8', font: '700 14px sans-serif' } },
      { type: 'text', left: '16%', top: '78%', style: { text: '弱一致', fill: '#22c55e', font: '700 14px sans-serif' } },
    ],
    series: [{
      type: 'scatter',
      symbolSize: (data: [number, number, number]) => Math.max(18, Math.min(48, data[2] / 4)),
      data: filteredThemes.map((item) => [
        item.sectorStrength,
        item.fundStrength,
        item.fundCount,
        item.fundGroup,
        item.signalType,
      ]),
      itemStyle: {
        color: (p: { data: [number, number, number, string, SignalType] }) => {
          const signal = p.data[4];
          if (signal === 'STRONG_CONFIRM') return '#ef4444';
          if (signal === 'TOP_DIVERGENCE') return '#f59e0b';
          if (signal === 'BOTTOM_REPAIR') return '#38bdf8';
          if (signal === 'WEAK_CONFIRM') return '#22c55e';
          return '#9ca3af';
        },
        opacity: 0.88,
      },
      label: {
        show: true,
        formatter: (p: { data: [number, number, number, string] }) => p.data[3],
        color: '#e5e7eb',
        fontSize: 11,
        position: 'right',
      },
      markLine: {
        silent: true,
        symbol: 'none',
        lineStyle: { color: '#4b5563', type: 'dashed' },
        data: [{ xAxis: 60 }, { yAxis: 60 }, { xAxis: 40 }, { yAxis: 40 }],
      },
    }],
  }), [filteredThemes]);

  const trendOption = useMemo(() => ({
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis' },
    legend: { data: ['基金组累计收益', '对应板块累计收益', '板块资金净流入'], textStyle: { color: '#aaa' }, top: 0 },
    grid: { left: 42, right: 46, top: 40, bottom: 28 },
    xAxis: { type: 'category', data: ['T-7', 'T-6', 'T-5', 'T-4', 'T-3', 'T-2', 'T-1', 'T'], axisLabel: { color: '#888' } },
    yAxis: [
      { type: 'value', axisLabel: { color: '#888', formatter: '{value}%' }, splitLine: { lineStyle: { color: '#2a2a35' } } },
      { type: 'value', axisLabel: { color: '#888', formatter: '{value}亿' }, splitLine: { show: false } },
    ],
    series: [
      { name: '基金组累计收益', type: 'line', smooth: true, data: selected.fundTrend, lineStyle: { color: '#38bdf8', width: 2 }, itemStyle: { color: '#38bdf8' } },
      { name: '对应板块累计收益', type: 'line', smooth: true, data: selected.sectorTrend, lineStyle: { color: '#ef4444', width: 2 }, itemStyle: { color: '#ef4444' } },
      { name: '板块资金净流入', type: 'bar', yAxisIndex: 1, data: selected.moneyTrend, itemStyle: { color: '#f59e0b', opacity: 0.68 } },
    ],
  }), [selected]);

  const themeColumns: ColumnsType<ThemeRow> = [
    {
      title: '主题',
      dataIndex: 'fundGroup',
      width: 138,
      render: (name: string, row) => (
        <button
          onClick={() => setSelectedKey(row.key)}
          style={{
            width: '100%',
            textAlign: 'left',
            border: 0,
            background: 'transparent',
            color: row.key === selected.key ? '#38bdf8' : '#e5e7eb',
            fontWeight: row.key === selected.key ? 800 : 600,
            cursor: 'pointer',
          }}
        >
          {name}
        </button>
      ),
    },
    {
      title: '基金',
      width: 76,
      render: (_, row) => <Text style={{ color: upDownColor(valueByWindow(row, windowKey, 'fund')) }}>{fmtPct(valueByWindow(row, windowKey, 'fund'))}</Text>,
    },
    {
      title: '板块',
      width: 76,
      render: (_, row) => <Text style={{ color: upDownColor(valueByWindow(row, windowKey, 'sector')) }}>{fmtPct(valueByWindow(row, windowKey, 'sector'))}</Text>,
    },
    {
      title: '信号',
      dataIndex: 'signalType',
      width: 94,
      render: (signal: SignalType) => <Tag color={signalMeta[signal].color}>{signalMeta[signal].label}</Tag>,
    },
  ];

  const leaderColumns: ColumnsType<StockEcho> = [
    { title: '个股', dataIndex: 'name', width: 96, render: (name: string, row) => <div><Text strong>{name}</Text><br /><Text type="secondary" style={{ fontSize: 11 }}>{row.code}</Text></div> },
    { title: '5日', dataIndex: 'pctChg5d', width: 68, render: (v: number) => <Text style={{ color: upDownColor(v), fontWeight: 700 }}>{fmtPct(v)}</Text> },
    { title: '净流入', dataIndex: 'netInflow', width: 82, render: (v: number) => <Text style={{ color: upDownColor(v) }}>{fmtMoney(v)}</Text> },
    { title: '角色', dataIndex: 'role', width: 92, render: (v: string) => <Tag>{v}</Tag> },
    { title: '贡献', dataIndex: 'contribution', width: 70, render: (v: number) => <Text style={{ color: upDownColor(v) }}>{v > 0 ? '+' : ''}{v.toFixed(2)}</Text> },
  ];

  const signalCounts = themes.reduce<Record<SignalType, number>>((acc, item) => {
    acc[item.signalType] = (acc[item.signalType] ?? 0) + 1;
    return acc;
  }, {} as Record<SignalType, number>);

  const avgUpRatio = Math.round(themes.reduce((sum, item) => sum + item.fundUpRatio, 0) / themes.length);
  const avgHighRatio = Math.round(themes.reduce((sum, item) => sum + item.fundNewHighRatio, 0) / themes.length);
  const avgLowRatio = Math.round(themes.reduce((sum, item) => sum + item.fundNewLowRatio, 0) / themes.length);
  const avgScore = Math.round(themes.reduce((sum, item) => sum + item.consistencyScore, 0) / themes.length);
  const latestNavDate = freshness?.summary?.max_nav_date ?? selected.navDate;
  const daysSinceNav = freshness?.summary?.days_since_nav ?? 0;

  return (
    <div style={{ padding: '20px 0 28px' }}>
      <Row align="middle" justify="space-between" style={{ marginBottom: 14 }}>
        <Col>
          <Space align="center">
            <ApartmentOutlined style={{ color: '#38bdf8', fontSize: 25 }} />
            <div>
              <Title level={3} style={{ margin: 0 }}>顶底一致性确认</Title>
              <Text type="secondary">用基金净值慢变量确认板块强弱、资金流向和个股扩散的顶底一致性</Text>
            </div>
          </Space>
        </Col>
        <Col>
          <Space>
            <DatePicker placeholder="选择分析日期" />
            <Radio.Group
              optionType="button"
              buttonStyle="solid"
              value={windowKey}
              onChange={(event) => setWindowKey(event.target.value)}
              options={[
                { label: '3日', value: '3d' },
                { label: '5日', value: '5d' },
                { label: '20日', value: '20d' },
              ]}
            />
          </Space>
        </Col>
      </Row>

      <Row gutter={12} style={{ marginBottom: 14 }}>
        <Col span={4}><Card size="small" variant="borderless"><Statistic title="最新净值" value={latestNavDate} valueStyle={{ color: '#e5e7eb', fontSize: 21 }} /></Card></Col>
        <Col span={4}><Card size="small" variant="borderless"><Statistic title="延迟" value={daysSinceNav} suffix="天" valueStyle={{ color: daysSinceNav > 2 ? '#f59e0b' : '#38bdf8' }} /></Card></Col>
        <Col span={4}><Card size="small" variant="borderless"><Statistic title="基金上涨比例" value={avgUpRatio} suffix="%" valueStyle={{ color: '#ef4444' }} /></Card></Col>
        <Col span={4}><Card size="small" variant="borderless"><Statistic title="20日新高" value={avgHighRatio} suffix="%" valueStyle={{ color: '#38bdf8' }} /></Card></Col>
        <Col span={4}><Card size="small" variant="borderless"><Statistic title="20日新低" value={avgLowRatio} suffix="%" valueStyle={{ color: '#22c55e' }} /></Card></Col>
        <Col span={4}><Card size="small" variant="borderless"><Statistic title="一致性总分" value={avgScore} valueStyle={{ color: '#e5e7eb' }} /></Card></Col>
      </Row>

      <Row gutter={14}>
        <Col span={7}>
          <Card size="small" title={<Space><FundProjectionScreenOutlined />基金主题组</Space>} variant="borderless" style={{ marginBottom: 12 }}>
            <Select
              value={signalFilter}
              onChange={setSignalFilter}
              style={{ width: '100%', marginBottom: 12 }}
              options={[
                { label: '全部信号', value: 'ALL' },
                { label: '强一致', value: 'STRONG_CONFIRM' },
                { label: '顶部背离', value: 'TOP_DIVERGENCE' },
                { label: '底部修复', value: 'BOTTOM_REPAIR' },
                { label: '弱一致', value: 'WEAK_CONFIRM' },
                { label: '分化观察', value: 'MIXED' },
              ]}
            />
            <Table
              rowKey="key"
              size="small"
              columns={themeColumns}
              dataSource={filteredThemes}
              pagination={false}
              scroll={{ y: 360 }}
              rowClassName={(row) => row.key === selected.key ? 'fund-consistency-selected-row' : ''}
              onRow={(row) => ({ onClick: () => setSelectedKey(row.key) })}
            />
          </Card>

          <Card size="small" title={<Space><WarningOutlined />信号统计</Space>} variant="borderless">
            <Space wrap>
              {(Object.keys(signalMeta) as SignalType[]).map((signal) => (
                <Tag key={signal} color={signalMeta[signal].color}>
                  {signalMeta[signal].label} {signalCounts[signal] ?? 0}
                </Tag>
              ))}
            </Space>
            <Divider style={{ margin: '12px 0' }} />
            <Text type="secondary">
              重点观察右下和左上象限：右下是价格强但基金弱的顶部背离，左上是价格弱但基金修复的底部信号。
            </Text>
          </Card>
        </Col>

        <Col span={10}>
          <Alert
            showIcon
            type="warning"
            message="今日顶底观察"
            description="半导体、机器人处于强一致；AI算力出现顶部背离；医药出现底部修复；金融地产仍是弱一致。"
            style={{ marginBottom: 12, background: '#241a0f', borderColor: '#7c4a03' }}
          />
          <Card size="small" title={<Space><RiseOutlined />顶底一致性矩阵</Space>} variant="borderless" style={{ marginBottom: 12 }}>
            <ReactECharts option={matrixOption} style={{ height: 410 }} />
          </Card>
          <Card size="small" title={<Space><LineChartOutlined />日报结论</Space>} variant="borderless">
            <div style={{ color: '#d1d5db', lineHeight: 1.8 }}>
              <div>强一致方向：半导体主题、机器人，基金净值与板块收益同步走强，资金净流入仍在扩散。</div>
              <div>顶部背离：AI算力，板块 5 日上涨 {fmtPct(5.4)}，但基金组仅 {fmtPct(1.2)}，且资金强度转负。</div>
              <div>底部修复：医药主题，板块仍弱但基金上涨比例回升，新低比例下降，资金流出收窄。</div>
              <div>弱一致：金融地产，基金净值、板块价格、资金流向和个股扩散同步走弱。</div>
            </div>
          </Card>
        </Col>

        <Col span={7}>
          <Card
            size="small"
            title={`${selected.fundGroup} 详情`}
            extra={<Tag color={signalMeta[selected.signalType].color}>{signalMeta[selected.signalType].label}</Tag>}
            variant="borderless"
            style={{ marginBottom: 12 }}
          >
            <Row gutter={[8, 8]}>
              <Col span={12}><Statistic title="基金5日" value={fmtPct(selected.fundRet5d)} valueStyle={{ color: upDownColor(selected.fundRet5d), fontSize: 21 }} /></Col>
              <Col span={12}><Statistic title="板块5日" value={fmtPct(selected.sectorRet5d)} valueStyle={{ color: upDownColor(selected.sectorRet5d), fontSize: 21 }} /></Col>
              <Col span={12}><Statistic title="资金5日" value={fmtMoney(selected.sectorMoneyflow5d)} valueStyle={{ color: upDownColor(selected.sectorMoneyflow5d), fontSize: 21 }} /></Col>
              <Col span={12}><Statistic title="上涨扩散" value={selected.sectorUpRatio} suffix="%" valueStyle={{ color: selected.sectorUpRatio >= 50 ? '#ef4444' : '#22c55e', fontSize: 21 }} /></Col>
            </Row>
            <Divider style={{ margin: '12px 0' }} />
            <Space direction="vertical" style={{ width: '100%' }} size={8}>
              <div><Text type="secondary">基金净值强度</Text><Progress percent={selected.fundStrength} size="small" strokeColor="#38bdf8" /></div>
              <div><Text type="secondary">板块价格强度</Text><Progress percent={selected.sectorStrength} size="small" strokeColor="#ef4444" /></div>
              <div><Text type="secondary">确认度</Text><Progress percent={selected.consistencyScore} size="small" strokeColor={selected.signalType === 'TOP_DIVERGENCE' ? '#f59e0b' : '#8b5cf6'} /></div>
            </Space>
            <div style={{ marginTop: 12, color: '#cbd5e1', lineHeight: 1.7 }}>
              最新净值日 {latestNavDate}。
              {selected.signalReason}
            </div>
          </Card>

          <Card size="small" title="基金 vs 板块走势" variant="borderless" style={{ marginBottom: 12 }}>
            <ReactECharts option={trendOption} style={{ height: 250 }} />
          </Card>

          <Card size="small" title="个股呼应" variant="borderless">
            <Table rowKey="code" size="small" columns={leaderColumns} dataSource={selected.leaders} pagination={false} scroll={{ x: 420 }} />
          </Card>
        </Col>
      </Row>

      <style jsx global>{`
        .fund-consistency-selected-row td {
          background: rgba(56, 189, 248, 0.14) !important;
        }
      `}</style>
    </div>
  );
}
