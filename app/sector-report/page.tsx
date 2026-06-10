'use client';

import React, { useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  DatePicker,
  Divider,
  Input,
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
  BellOutlined,
  FundOutlined,
  LineChartOutlined,
  SearchOutlined,
  StarOutlined,
  StockOutlined,
} from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';

const { Text, Title } = Typography;

type SectorType = '行业' | '概念' | '宽基';
type WindowKey = '1d' | '2d' | '3d' | '5d';
type SortKey = 'strengthScore' | 'pctChg' | 'netInflow' | 'flowStrength' | 'amountRatio' | 'abnormalScore';

interface SectorRow {
  code: string;
  name: string;
  type: SectorType;
  pctChg: number;
  ret2d: number;
  ret3d: number;
  ret5d: number;
  amount: number;
  amountRatio: number;
  netInflow: number;
  flowStrength: number;
  relative3d: number;
  strengthScore: number;
  abnormalScore: number;
  upCount: number;
  downCount: number;
  limitUp: number;
  limitDown: number;
  trend: number[];
  flows: number[];
  status: string;
}

interface StockMove {
  code: string;
  name: string;
  pctChg: number;
  amount: number;
  turnover: number;
  volumeRatio: number;
  netInflow: number;
  contribution: number;
  tags: string[];
}

const sectors: SectorRow[] = [
  {
    code: '885756.TI',
    name: '半导体',
    type: '概念',
    pctChg: 3.42,
    ret2d: 5.18,
    ret3d: 7.64,
    ret5d: 11.3,
    amount: 1248,
    amountRatio: 1.42,
    netInflow: 38.2,
    flowStrength: 3.06,
    relative3d: 5.2,
    strengthScore: 94,
    abnormalScore: 91,
    upCount: 84,
    downCount: 12,
    limitUp: 7,
    limitDown: 0,
    trend: [0.3, 1.1, 0.6, 1.8, 2.5, 3.7, 5.1, 7.64],
    flows: [-4.2, 8.4, 5.7, 14.2, 17.5, 22.8, 31.4, 38.2],
    status: '强势主线',
  },
  {
    code: '885517.TI',
    name: '机器人',
    type: '概念',
    pctChg: 2.87,
    ret2d: 4.12,
    ret3d: 6.28,
    ret5d: 9.46,
    amount: 872,
    amountRatio: 1.35,
    netInflow: 21.5,
    flowStrength: 2.47,
    relative3d: 3.9,
    strengthScore: 88,
    abnormalScore: 83,
    upCount: 61,
    downCount: 18,
    limitUp: 5,
    limitDown: 0,
    trend: [-0.4, 0.2, 1.1, 1.7, 3.2, 4.1, 5.3, 6.28],
    flows: [1.8, -2.1, 4.6, 7.3, 9.8, 15.1, 18.4, 21.5],
    status: '强势延续',
  },
  {
    code: '801750.SI',
    name: '通信设备',
    type: '行业',
    pctChg: 2.15,
    ret2d: 3.02,
    ret3d: 4.82,
    ret5d: 6.91,
    amount: 618,
    amountRatio: 1.21,
    netInflow: 13.1,
    flowStrength: 2.12,
    relative3d: 2.4,
    strengthScore: 78,
    abnormalScore: 61,
    upCount: 42,
    downCount: 15,
    limitUp: 3,
    limitDown: 0,
    trend: [0.1, -0.2, 0.9, 1.4, 2.3, 3.4, 4.2, 4.82],
    flows: [-1.2, 1.8, 2.6, 5.1, 8.6, 11.4, 10.2, 13.1],
    status: '资金确认',
  },
  {
    code: '885934.TI',
    name: 'AI应用',
    type: '概念',
    pctChg: 1.72,
    ret2d: 2.24,
    ret3d: 3.18,
    ret5d: 4.35,
    amount: 742,
    amountRatio: 1.08,
    netInflow: 18.7,
    flowStrength: 2.52,
    relative3d: 0.8,
    strengthScore: 72,
    abnormalScore: 46,
    upCount: 54,
    downCount: 24,
    limitUp: 2,
    limitDown: 0,
    trend: [-1, -0.6, 0.2, 0.7, 1.8, 2.4, 2.9, 3.18],
    flows: [2.4, 6.1, 9.5, 8.8, 12.6, 16.3, 17.2, 18.7],
    status: '资金潜伏',
  },
  {
    code: '000300.SH',
    name: '沪深300',
    type: '宽基',
    pctChg: 0.62,
    ret2d: 0.9,
    ret3d: 1.41,
    ret5d: 2.06,
    amount: 3280,
    amountRatio: 1.03,
    netInflow: 28.5,
    flowStrength: 0.87,
    relative3d: 0,
    strengthScore: 55,
    abnormalScore: 18,
    upCount: 196,
    downCount: 102,
    limitUp: 8,
    limitDown: 1,
    trend: [-0.3, -0.1, 0.2, 0.4, 0.8, 1, 1.2, 1.41],
    flows: [-12.4, 8.1, 11.5, 19.4, 22.6, 18.1, 24.8, 28.5],
    status: '基准偏强',
  },
  {
    code: '801780.SI',
    name: '银行',
    type: '行业',
    pctChg: -1.16,
    ret2d: -1.92,
    ret3d: -2.48,
    ret5d: -3.76,
    amount: 456,
    amountRatio: 1.18,
    netInflow: -14.8,
    flowStrength: -3.25,
    relative3d: -3.9,
    strengthScore: 21,
    abnormalScore: 52,
    upCount: 7,
    downCount: 35,
    limitUp: 0,
    limitDown: 0,
    trend: [1.4, 0.8, 0.2, -0.4, -0.9, -1.5, -2.1, -2.48],
    flows: [3.8, -1.2, -4.3, -8.1, -10.6, -12.2, -13.5, -14.8],
    status: '资金撤退',
  },
  {
    code: '801180.SI',
    name: '房地产',
    type: '行业',
    pctChg: -2.41,
    ret2d: -4.18,
    ret3d: -6.8,
    ret5d: -9.14,
    amount: 392,
    amountRatio: 1.46,
    netInflow: -31.2,
    flowStrength: -7.96,
    relative3d: -8.2,
    strengthScore: 12,
    abnormalScore: 88,
    upCount: 6,
    downCount: 58,
    limitUp: 0,
    limitDown: 3,
    trend: [0.6, -0.5, -1.6, -2.8, -4.2, -5.7, -6.2, -6.8],
    flows: [-2.1, -5.4, -9.8, -14.6, -19.3, -24.8, -29.4, -31.2],
    status: '弱势撤退',
  },
  {
    code: '801950.SI',
    name: '煤炭',
    type: '行业',
    pctChg: -1.84,
    ret2d: -3.22,
    ret3d: -4.96,
    ret5d: -6.35,
    amount: 286,
    amountRatio: 1.31,
    netInflow: -18.7,
    flowStrength: -6.54,
    relative3d: -6.4,
    strengthScore: 16,
    abnormalScore: 75,
    upCount: 5,
    downCount: 28,
    limitUp: 0,
    limitDown: 1,
    trend: [0.4, 0.1, -0.8, -1.7, -2.4, -3.3, -4.1, -4.96],
    flows: [1.1, -3.6, -7.4, -8.9, -12.1, -14.6, -16.9, -18.7],
    status: '趋势转弱',
  },
];

const stockMoves: Record<string, StockMove[]> = {
  '885756.TI': [
    { code: '688256.SH', name: '寒武纪', pctChg: 9.8, amount: 86.4, turnover: 6.8, volumeRatio: 2.4, netInflow: 8.7, contribution: 0.48, tags: ['放量上涨', '资金抢筹'] },
    { code: '688981.SH', name: '中芯国际', pctChg: 5.6, amount: 124.2, turnover: 3.1, volumeRatio: 1.9, netInflow: 6.4, contribution: 0.42, tags: ['权重贡献', '资金流入'] },
    { code: '002371.SZ', name: '北方华创', pctChg: 6.3, amount: 72.1, turnover: 4.9, volumeRatio: 2.1, netInflow: 5.8, contribution: 0.36, tags: ['放量上涨'] },
    { code: '603986.SH', name: '兆易创新', pctChg: 4.7, amount: 49.3, turnover: 5.4, volumeRatio: 1.7, netInflow: 3.1, contribution: 0.24, tags: ['高换手'] },
  ],
  '885517.TI': [
    { code: '300124.SZ', name: '汇川技术', pctChg: 4.9, amount: 58.8, turnover: 2.6, volumeRatio: 1.8, netInflow: 4.2, contribution: 0.34, tags: ['权重贡献'] },
    { code: '002031.SZ', name: '巨轮智能', pctChg: 10, amount: 36.5, turnover: 15.3, volumeRatio: 3.1, netInflow: 2.9, contribution: 0.31, tags: ['涨停', '高换手'] },
    { code: '688017.SH', name: '绿的谐波', pctChg: 7.4, amount: 25.7, turnover: 8.2, volumeRatio: 2.6, netInflow: 2.1, contribution: 0.27, tags: ['放量上涨'] },
  ],
  default: [
    { code: '000001.SZ', name: '样本龙头', pctChg: 3.2, amount: 31.4, turnover: 3.8, volumeRatio: 1.6, netInflow: 1.8, contribution: 0.22, tags: ['资金流入'] },
    { code: '000002.SZ', name: '样本权重', pctChg: -1.5, amount: 26.1, turnover: 2.1, volumeRatio: 1.2, netInflow: -1.2, contribution: -0.16, tags: ['拖累板块'] },
    { code: '000003.SZ', name: '样本异动', pctChg: 6.8, amount: 18.9, turnover: 9.5, volumeRatio: 2.2, netInflow: 1.4, contribution: 0.18, tags: ['高换手', '放量上涨'] },
  ],
};

const fmtPct = (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(2)}%`;
const fmtMoney = (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(1)}亿`;
const upDownColor = (v: number) => (v > 0 ? '#ef4444' : v < 0 ? '#22c55e' : '#9ca3af');

function abnormalTags(row: SectorRow) {
  const tags: { label: string; color: string }[] = [];
  if (row.ret2d > 4 && row.amountRatio > 1.25) tags.push({ label: '2日急涨', color: 'red' });
  if (row.ret3d > 6 && row.flowStrength > 0) tags.push({ label: '3日强势', color: 'volcano' });
  if (row.ret5d > 9 && row.amountRatio > 1.3) tags.push({ label: '5日过热', color: 'orange' });
  if (row.ret2d < -3 && row.netInflow < 0) tags.push({ label: '2日急跌', color: 'green' });
  if (row.ret3d < -5 && row.flowStrength < 0) tags.push({ label: '3日撤退', color: 'cyan' });
  if (row.ret5d < -6 && row.amountRatio > 1.2) tags.push({ label: '5日转弱', color: 'blue' });
  return tags.length ? tags : [{ label: row.status, color: row.pctChg >= 0 ? 'red' : 'green' }];
}

export default function SectorReportPage() {
  const [sectorType, setSectorType] = useState<'全部' | SectorType>('全部');
  const [windowKey, setWindowKey] = useState<WindowKey>('3d');
  const [sortKey, setSortKey] = useState<SortKey>('strengthScore');
  const [query, setQuery] = useState('');
  const [selectedCode, setSelectedCode] = useState(sectors[0].code);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sectors
      .filter((s) => sectorType === '全部' || s.type === sectorType)
      .filter((s) => !q || s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q))
      .sort((a, b) => b[sortKey] - a[sortKey]);
  }, [query, sectorType, sortKey]);

  const selected = sectors.find((s) => s.code === selectedCode) ?? sectors[0];
  const moves = stockMoves[selected.code] ?? stockMoves.default;
  const upSectors = sectors.filter((s) => s.pctChg > 0).length;
  const totalInflow = sectors.reduce((sum, s) => sum + s.netInflow, 0);
  const abnormalUp = sectors.filter((s) => s.ret5d > 8 || s.ret3d > 6 || s.ret2d > 4).length;
  const abnormalDown = sectors.filter((s) => s.ret5d < -6 || s.ret3d < -5 || s.ret2d < -3).length;

  const matrixOption = useMemo(() => ({
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'item',
      formatter: (p: { data: [number, number, number, string, SectorType, number] }) => {
        const [x, y, size, name, type, score] = p.data;
        return `${name}<br/>类型：${type}<br/>涨跌幅：${fmtPct(x)}<br/>资金强度：${fmtPct(y)}<br/>成交额：${size.toFixed(0)}亿<br/>强弱分：${score}`;
      },
    },
    grid: { left: 46, right: 24, top: 28, bottom: 44 },
    xAxis: {
      name: '涨跌幅',
      nameTextStyle: { color: '#8c8c8c' },
      axisLabel: { color: '#8c8c8c', formatter: '{value}%' },
      splitLine: { lineStyle: { color: '#2a2a35' } },
    },
    yAxis: {
      name: '资金强度',
      nameTextStyle: { color: '#8c8c8c' },
      axisLabel: { color: '#8c8c8c', formatter: '{value}%' },
      splitLine: { lineStyle: { color: '#2a2a35' } },
    },
    series: [{
      type: 'scatter',
      symbolSize: (data: [number, number, number]) => Math.max(16, Math.min(46, data[2] / 32)),
      data: filtered.map((s) => [s.pctChg, s.flowStrength, s.amount, s.name, s.type, s.strengthScore]),
      itemStyle: {
        color: (p: { data: [number, number, number] }) => {
          const pct = p.data[0];
          const flow = p.data[1];
          if (pct > 0 && flow > 0) return '#ef4444';
          if (pct < 0 && flow < 0) return '#22c55e';
          if (pct > 0 && flow < 0) return '#f59e0b';
          return '#38bdf8';
        },
        opacity: 0.86,
      },
      label: {
        show: true,
        formatter: (p: { data: [number, number, number, string] }) => p.data[3],
        color: '#d6d6d6',
        fontSize: 11,
        position: 'right',
      },
    }],
  }), [filtered]);

  const trendOption = useMemo(() => {
    const dates = ['T-7', 'T-6', 'T-5', 'T-4', 'T-3', 'T-2', 'T-1', 'T'];
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis' },
      legend: { data: ['累计收益', '资金净流入'], textStyle: { color: '#aaa' }, top: 0 },
      grid: { left: 42, right: 42, top: 36, bottom: 26 },
      xAxis: { type: 'category', data: dates, axisLabel: { color: '#888' } },
      yAxis: [
        { type: 'value', axisLabel: { color: '#888', formatter: '{value}%' }, splitLine: { lineStyle: { color: '#2a2a35' } } },
        { type: 'value', axisLabel: { color: '#888', formatter: '{value}亿' }, splitLine: { show: false } },
      ],
      series: [
        { name: '累计收益', type: 'line', smooth: true, data: selected.trend, lineStyle: { color: '#ef4444', width: 2 }, itemStyle: { color: '#ef4444' } },
        { name: '资金净流入', type: 'bar', yAxisIndex: 1, data: selected.flows, itemStyle: { color: '#38bdf8', opacity: 0.7 } },
      ],
    };
  }, [selected]);

  const sectorColumns: ColumnsType<SectorRow> = [
    {
      title: '板块',
      dataIndex: 'name',
      width: 130,
      fixed: 'left',
      render: (name: string, row) => (
        <Space size={6}>
          <Button size="small" type={row.code === selected.code ? 'primary' : 'text'} icon={<StarOutlined />} onClick={() => setSelectedCode(row.code)} />
          <span>{name}</span>
        </Space>
      ),
    },
    { title: '类型', dataIndex: 'type', width: 72, render: (v: SectorType) => <Tag>{v}</Tag> },
    { title: '当日', dataIndex: 'pctChg', width: 78, sorter: (a, b) => a.pctChg - b.pctChg, render: (v: number) => <Text style={{ color: upDownColor(v), fontWeight: 700 }}>{fmtPct(v)}</Text> },
    { title: '2日', dataIndex: 'ret2d', width: 78, render: (v: number) => <Text style={{ color: upDownColor(v) }}>{fmtPct(v)}</Text> },
    { title: '3日', dataIndex: 'ret3d', width: 78, render: (v: number) => <Text style={{ color: upDownColor(v) }}>{fmtPct(v)}</Text> },
    { title: '5日', dataIndex: 'ret5d', width: 78, render: (v: number) => <Text style={{ color: upDownColor(v) }}>{fmtPct(v)}</Text> },
    { title: '成交额', dataIndex: 'amount', width: 92, render: (v: number) => `${v.toFixed(0)}亿` },
    { title: '量能', dataIndex: 'amountRatio', width: 82, render: (v: number) => `${v.toFixed(2)}x` },
    { title: '净流入', dataIndex: 'netInflow', width: 96, render: (v: number) => <Text style={{ color: upDownColor(v) }}>{fmtMoney(v)}</Text> },
    { title: '资金强度', dataIndex: 'flowStrength', width: 92, render: (v: number) => <Text style={{ color: upDownColor(v) }}>{fmtPct(v)}</Text> },
    { title: '强弱分', dataIndex: 'strengthScore', width: 96, render: (v: number) => <Progress percent={v} size="small" showInfo={false} strokeColor={v > 70 ? '#ef4444' : v < 30 ? '#22c55e' : '#f59e0b'} /> },
    { title: '异常', width: 170, render: (_, row) => abnormalTags(row).map((t) => <Tag key={t.label} color={t.color}>{t.label}</Tag>) },
  ];

  const stockColumns: ColumnsType<StockMove> = [
    { title: '个股', dataIndex: 'name', width: 92, render: (name: string, row) => <div><Text strong>{name}</Text><br /><Text type="secondary" style={{ fontSize: 11 }}>{row.code}</Text></div> },
    { title: '涨跌幅', dataIndex: 'pctChg', width: 78, render: (v: number) => <Text style={{ color: upDownColor(v), fontWeight: 700 }}>{fmtPct(v)}</Text> },
    { title: '成交额', dataIndex: 'amount', width: 76, render: (v: number) => `${v.toFixed(1)}亿` },
    { title: '换手', dataIndex: 'turnover', width: 68, render: (v: number) => `${v.toFixed(1)}%` },
    { title: '量比', dataIndex: 'volumeRatio', width: 58, render: (v: number) => v.toFixed(1) },
    { title: '净流入', dataIndex: 'netInflow', width: 78, render: (v: number) => <Text style={{ color: upDownColor(v) }}>{fmtMoney(v)}</Text> },
    { title: '异动', dataIndex: 'tags', render: (tags: string[]) => tags.map((tag) => <Tag key={tag} color={tag.includes('拖累') ? 'green' : 'red'}>{tag}</Tag>) },
  ];

  return (
    <div style={{ padding: '20px 0 28px' }}>
      <Row align="middle" justify="space-between" style={{ marginBottom: 14 }}>
        <Col>
          <Space align="center">
            <StockOutlined style={{ color: '#38bdf8', fontSize: 24 }} />
            <div>
              <Title level={3} style={{ margin: 0 }}>板块强弱与资金流向日报</Title>
              <Text type="secondary">基于 Tushare index_daily，联动板块强弱、资金流向和个股异动</Text>
            </div>
          </Space>
        </Col>
        <Col>
          <Space>
            <DatePicker placeholder="选择交易日" />
            <Button icon={<BellOutlined />}>提醒配置</Button>
          </Space>
        </Col>
      </Row>

      <Row gutter={12} style={{ marginBottom: 14 }}>
        <Col span={5}><Card size="small" variant="borderless"><Statistic title="上涨板块" value={`${upSectors}/${sectors.length}`} valueStyle={{ color: '#ef4444' }} /></Card></Col>
        <Col span={5}><Card size="small" variant="borderless"><Statistic title="强势扩散度" value={Math.round((upSectors / sectors.length) * 100)} suffix="%" valueStyle={{ color: '#38bdf8' }} /></Card></Col>
        <Col span={5}><Card size="small" variant="borderless"><Statistic title="板块净流入" value={totalInflow.toFixed(1)} suffix="亿" valueStyle={{ color: upDownColor(totalInflow) }} /></Card></Col>
        <Col span={5}><Card size="small" variant="borderless"><Statistic title="异常上涨" value={abnormalUp} suffix="个" valueStyle={{ color: '#f97316' }} /></Card></Col>
        <Col span={4}><Card size="small" variant="borderless"><Statistic title="异常下跌" value={abnormalDown} suffix="个" valueStyle={{ color: '#22c55e' }} /></Card></Col>
      </Row>

      <Row gutter={14}>
        <Col span={5}>
          <Card size="small" title={<Space><SearchOutlined />板块池</Space>} variant="borderless" styles={{ body: { padding: 12 } }}>
            <Input allowClear placeholder="搜索板块 / 指数代码" value={query} onChange={(e) => setQuery(e.target.value)} style={{ marginBottom: 10 }} />
            <Radio.Group block optionType="button" buttonStyle="solid" value={sectorType} onChange={(e) => setSectorType(e.target.value)} options={['全部', '行业', '概念', '宽基']} style={{ marginBottom: 10 }} />
            <Radio.Group
              block
              optionType="button"
              value={windowKey}
              onChange={(e) => setWindowKey(e.target.value)}
              options={[
                { label: '1日', value: '1d' },
                { label: '2日', value: '2d' },
                { label: '3日', value: '3d' },
                { label: '5日', value: '5d' },
              ]}
              style={{ marginBottom: 10 }}
            />
            <Select
              value={sortKey}
              onChange={setSortKey}
              style={{ width: '100%', marginBottom: 12 }}
              options={[
                { label: '强弱分', value: 'strengthScore' },
                { label: '当日涨跌幅', value: 'pctChg' },
                { label: '资金净流入', value: 'netInflow' },
                { label: '资金强度', value: 'flowStrength' },
                { label: '成交额放大', value: 'amountRatio' },
                { label: '异常分数', value: 'abnormalScore' },
              ]}
            />
            <div style={{ display: 'grid', gap: 8 }}>
              {filtered.map((s) => {
                const active = s.code === selected.code;
                const ret = windowKey === '1d' ? s.pctChg : windowKey === '2d' ? s.ret2d : windowKey === '3d' ? s.ret3d : s.ret5d;
                return (
                  <button
                    key={s.code}
                    onClick={() => setSelectedCode(s.code)}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      padding: '10px 11px',
                      borderRadius: 6,
                      border: active ? '1px solid #38bdf8' : '1px solid #2a2a3a',
                      background: active ? '#123040' : '#1a1a2a',
                      color: '#e5e7eb',
                      cursor: 'pointer',
                    }}
                  >
                    <Row justify="space-between" align="middle">
                      <Col>
                        <div style={{ fontWeight: 700 }}>{s.name}</div>
                        <Text type="secondary" style={{ fontSize: 11 }}>{s.type} · {s.status}</Text>
                      </Col>
                      <Col style={{ textAlign: 'right' }}>
                        <div style={{ color: upDownColor(ret), fontWeight: 800 }}>{fmtPct(ret)}</div>
                        <Text style={{ color: upDownColor(s.netInflow), fontSize: 11 }}>{fmtMoney(s.netInflow)}</Text>
                      </Col>
                    </Row>
                  </button>
                );
              })}
            </div>
          </Card>
        </Col>

        <Col span={12}>
          <Alert
            showIcon
            type="warning"
            message="异常提醒"
            description="5日异常上涨：半导体、机器人；3日异常下跌：房地产、煤炭。优先检查是否有资金同步、成交额放大和板块内涨跌家数扩散。"
            style={{ marginBottom: 12, background: '#241a0f', borderColor: '#7c4a03' }}
          />
          <Card size="small" title={<Space><FundOutlined />强弱矩阵</Space>} variant="borderless" style={{ marginBottom: 12 }}>
            <ReactECharts option={matrixOption} style={{ height: 330 }} />
          </Card>
          <Card size="small" title={<Space><LineChartOutlined />板块强弱表</Space>} variant="borderless">
            <Table
              rowKey="code"
              size="small"
              columns={sectorColumns}
              dataSource={filtered}
              pagination={false}
              scroll={{ x: 1160, y: 360 }}
              onRow={(row) => ({ onClick: () => setSelectedCode(row.code) })}
              rowClassName={(row) => row.code === selected.code ? 'sector-report-selected-row' : ''}
            />
          </Card>
        </Col>

        <Col span={7}>
          <Card
            size="small"
            title={`${selected.name} 详情`}
            extra={<Tag color={selected.pctChg >= 0 ? 'red' : 'green'}>{selected.status}</Tag>}
            variant="borderless"
            style={{ marginBottom: 12 }}
          >
            <Row gutter={[8, 8]}>
              <Col span={8}><Statistic title="当日" value={fmtPct(selected.pctChg)} valueStyle={{ color: upDownColor(selected.pctChg), fontSize: 22 }} /></Col>
              <Col span={8}><Statistic title="3日" value={fmtPct(selected.ret3d)} valueStyle={{ color: upDownColor(selected.ret3d), fontSize: 22 }} /></Col>
              <Col span={8}><Statistic title="5日" value={fmtPct(selected.ret5d)} valueStyle={{ color: upDownColor(selected.ret5d), fontSize: 22 }} /></Col>
              <Col span={12}><Statistic title="净流入" value={fmtMoney(selected.netInflow)} valueStyle={{ color: upDownColor(selected.netInflow), fontSize: 20 }} /></Col>
              <Col span={12}><Statistic title="成交额/5日均值" value={`${selected.amountRatio.toFixed(2)}x`} valueStyle={{ color: '#38bdf8', fontSize: 20 }} /></Col>
            </Row>
            <Divider style={{ margin: '12px 0' }} />
            <Space wrap>{abnormalTags(selected).map((t) => <Tag key={t.label} color={t.color}>{t.label}</Tag>)}</Space>
            <div style={{ marginTop: 12, color: '#cbd5e1', lineHeight: 1.7 }}>
              {selected.name} 当前属于{selected.status}。3日相对沪深300超额收益 {fmtPct(selected.relative3d)}，
              资金强度 {fmtPct(selected.flowStrength)}，上涨家数 {selected.upCount}，下跌家数 {selected.downCount}。
            </div>
          </Card>

          <Card size="small" title="走势与资金" variant="borderless" style={{ marginBottom: 12 }}>
            <ReactECharts option={trendOption} style={{ height: 230 }} />
          </Card>

          <Card size="small" title="板块内个股异动" variant="borderless">
            <Table rowKey="code" size="small" columns={stockColumns} dataSource={moves} pagination={false} scroll={{ x: 620, y: 260 }} />
          </Card>
        </Col>
      </Row>

      <style jsx global>{`
        .sector-report-selected-row td {
          background: rgba(56, 189, 248, 0.14) !important;
        }
      `}</style>
    </div>
  );
}
