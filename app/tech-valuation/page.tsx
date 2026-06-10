'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
  Input,
  Progress,
  Radio,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  AppstoreOutlined,
  BarChartOutlined,
  FundProjectionScreenOutlined,
  LineChartOutlined,
  ReloadOutlined,
  SearchOutlined,
  StockOutlined,
} from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';

const { Text, Title } = Typography;

type MetricKey = 'ret_20d' | 'pe_ttm' | 'pb' | 'valuation_score' | 'total_yi';

interface TrendPoint {
  date: string;
  ret: number;
}

interface MatrixCell {
  bucket: string;
  industry: string;
  count: number;
  group: string;
}

interface GroupSummary {
  group: string;
  bucket: string;
  industry: string;
  count: number;
  total_mv_yi: number;
  median_pe_ttm: number | null;
  median_pb: number | null;
  ret_1d: number | null;
  ret_5d: number | null;
  ret_20d: number | null;
  ret_60d: number | null;
  score: number;
  trend: TrendPoint[];
  top_members: StockRow[];
}

interface StockRow {
  symbol: string;
  ts_code: string;
  name: string;
  market: string;
  industry: string;
  market_bucket: string;
  valuation_group: string;
  total_yi: number;
  circ_yi: number;
  pe_ttm: number | null;
  pb: number | null;
  turnover_rate: number | null;
  volume_ratio: number | null;
  dv_ttm: number | null;
  latest_close: number | null;
  amount_latest: number | null;
  ret_1d: number | null;
  ret_5d: number | null;
  ret_20d: number | null;
  ret_60d: number | null;
  pe_pct_industry: number | null;
  pb_pct_industry: number | null;
  valuation_zone: string;
  valuation_score: number;
}

interface TechValuationData {
  asOf: string;
  source: string;
  universe: {
    industries: string[];
    buckets: string[];
    stockCount: number;
    groupCount: number;
  };
  matrix: MatrixCell[];
  groups: GroupSummary[];
  stocks: StockRow[];
}

const bucketOrder = [
  '科技_5000亿以上',
  '科技_4000-5000亿',
  '科技_3000-4000亿',
  '科技_2000-3000亿',
  '科技_1000-2000亿',
  '科技_0000-1000亿',
];

const industryOrder = ['半导体', '元器件', '通信设备', '软件服务', 'IT设备', '互联网', '电信运营'];

const zoneColors: Record<string, string> = {
  低估值: 'green',
  合理区: 'blue',
  偏贵: 'orange',
  高估值: 'red',
  估值缺失: 'default',
};

const metricOptions = [
  { label: '20日走势', value: 'ret_20d' },
  { label: 'PE估值', value: 'pe_ttm' },
  { label: 'PB估值', value: 'pb' },
  { label: '估值得分', value: 'valuation_score' },
  { label: '总市值', value: 'total_yi' },
];

function fmtNumber(v: number | null | undefined, digits = 2) {
  if (v === null || v === undefined || Number.isNaN(v)) return '-';
  return v.toFixed(digits);
}

function fmtPct(v: number | null | undefined) {
  if (v === null || v === undefined || Number.isNaN(v)) return '-';
  return `${v > 0 ? '+' : ''}${v.toFixed(2)}%`;
}

function fmtYi(v: number | null | undefined, digits = 0) {
  if (v === null || v === undefined || Number.isNaN(v)) return '-';
  return `${v.toFixed(digits)}亿`;
}

function upDownColor(v: number | null | undefined) {
  if (v === null || v === undefined) return '#9ca3af';
  return v > 0 ? '#ef4444' : v < 0 ? '#22c55e' : '#9ca3af';
}

function metricValue(group: GroupSummary, key: MetricKey) {
  if (key === 'pe_ttm') return group.median_pe_ttm;
  if (key === 'pb') return group.median_pb;
  if (key === 'valuation_score') return group.score;
  if (key === 'total_yi') return group.total_mv_yi;
  return group.ret_20d;
}

function metricLabel(key: MetricKey, value: number | null | undefined) {
  if (key === 'ret_20d') return fmtPct(value);
  if (key === 'total_yi') return fmtYi(value);
  if (key === 'valuation_score') return fmtNumber(value, 1);
  return fmtNumber(value);
}

function stockSortValue(row: StockRow, key: MetricKey) {
  if (key === 'valuation_score') return row.valuation_score;
  const value = row[key as keyof StockRow];
  return typeof value === 'number' ? value : -Infinity;
}

export default function TechValuationPage() {
  const [data, setData] = useState<TechValuationData | null>(null);
  const [loading, setLoading] = useState(true);
  const [bucket, setBucket] = useState('全部');
  const [industry, setIndustry] = useState('全部');
  const [zone, setZone] = useState('全部');
  const [metric, setMetric] = useState<MetricKey>('ret_20d');
  const [query, setQuery] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<string>('');

  useEffect(() => {
    fetch('/data/tech-valuation-system.json')
      .then((res) => res.json())
      .then((payload: TechValuationData) => {
        setData(payload);
        setSelectedGroup(payload.groups.find((item) => item.count > 0)?.group ?? '');
      })
      .finally(() => setLoading(false));
  }, []);

  const groups = data?.groups ?? [];
  const stocks = data?.stocks ?? [];

  const filteredGroups = useMemo(() => {
    return groups.filter((item) => {
      if (bucket !== '全部' && item.bucket !== bucket) return false;
      if (industry !== '全部' && item.industry !== industry) return false;
      return true;
    });
  }, [bucket, groups, industry]);

  const selected = groups.find((item) => item.group === selectedGroup) ?? filteredGroups[0] ?? groups[0];

  const filteredStocks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return stocks
      .filter((item) => (bucket === '全部' || item.market_bucket === bucket))
      .filter((item) => (industry === '全部' || item.industry === industry))
      .filter((item) => (zone === '全部' || item.valuation_zone === zone))
      .filter((item) => !q || item.name.toLowerCase().includes(q) || item.symbol.includes(q) || item.ts_code.toLowerCase().includes(q))
      .sort((a, b) => stockSortValue(b, metric) - stockSortValue(a, metric));
  }, [bucket, industry, metric, query, stocks, zone]);

  const totalMv = filteredStocks.reduce((sum, item) => sum + item.total_yi, 0);
  const medianPe = useMemo(() => {
    const values = filteredStocks.map((item) => item.pe_ttm).filter((v): v is number => typeof v === 'number').sort((a, b) => a - b);
    return values.length ? values[Math.floor(values.length / 2)] : null;
  }, [filteredStocks]);
  const avgRet20 = useMemo(() => {
    const values = filteredStocks.map((item) => item.ret_20d).filter((v): v is number => typeof v === 'number');
    return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
  }, [filteredStocks]);

  const heatmapOption = useMemo(() => {
    const byGroup = new Map(groups.map((item) => [item.group, item]));
    const seriesData = bucketOrder.flatMap((bucketName, y) =>
      industryOrder.map((industryName, x) => {
        const item = byGroup.get(`${bucketName}_${industryName}`);
        const value = item ? metricValue(item, metric) : null;
        return [x, y, value, item?.count ?? 0, item?.group ?? `${bucketName}_${industryName}`];
      }),
    );

    const numericValues = seriesData.map((item) => item[2]).filter((value): value is number => typeof value === 'number');
    const min = numericValues.length ? Math.min(...numericValues) : 0;
    const max = numericValues.length ? Math.max(...numericValues) : 100;

    return {
      backgroundColor: 'transparent',
      tooltip: {
        formatter: (p: { data: [number, number, number | null, number, string] }) => {
          const [x, y, value, count] = p.data;
          return `${bucketOrder[y]} / ${industryOrder[x]}<br/>成分股：${count}只<br/>${metricOptions.find((item) => item.value === metric)?.label}：${metricLabel(metric, value)}`;
        },
      },
      grid: { left: 94, right: 24, top: 28, bottom: 54 },
      xAxis: { type: 'category', data: industryOrder, axisLabel: { color: '#cbd5e1', interval: 0 } },
      yAxis: { type: 'category', data: bucketOrder, axisLabel: { color: '#cbd5e1' } },
      visualMap: {
        min,
        max,
        calculable: true,
        orient: 'horizontal',
        left: 'center',
        bottom: 0,
        textStyle: { color: '#94a3b8' },
        inRange: { color: metric === 'ret_20d' ? ['#16a34a', '#334155', '#dc2626'] : ['#0f766e', '#334155', '#f97316'] },
      },
      series: [
        {
          type: 'heatmap',
          data: seriesData,
          label: {
            show: true,
            formatter: (p: { data: [number, number, number | null, number] }) => {
              const value = p.data[2];
              const count = p.data[3];
              return count ? `${metricLabel(metric, value)}\n${count}只` : '';
            },
            color: '#f8fafc',
            fontSize: 11,
          },
          emphasis: { itemStyle: { borderColor: '#38bdf8', borderWidth: 2 } },
        },
      ],
    };
  }, [groups, metric]);

  const trendOption = useMemo(() => {
    const targetGroups = filteredGroups.slice().sort((a, b) => (b.ret_20d ?? -999) - (a.ret_20d ?? -999)).slice(0, 8);
    const dates = targetGroups[0]?.trend.map((item) => item.date.slice(4)) ?? [];
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis' },
      legend: { type: 'scroll', textStyle: { color: '#cbd5e1' }, top: 0 },
      grid: { left: 42, right: 24, top: 42, bottom: 28 },
      xAxis: { type: 'category', data: dates, axisLabel: { color: '#94a3b8' } },
      yAxis: { type: 'value', axisLabel: { color: '#94a3b8', formatter: '{value}%' }, splitLine: { lineStyle: { color: '#263244' } } },
      series: targetGroups.map((item) => ({
        name: `${item.bucket.replace('科技_', '')}_${item.industry}`,
        type: 'line',
        smooth: true,
        showSymbol: false,
        data: item.trend.map((point) => point.ret),
      })),
    };
  }, [filteredGroups]);

  const scatterOption = useMemo(() => {
    const rows = filteredStocks.filter((item) => item.pe_ttm !== null && item.ret_20d !== null).slice(0, 240);
    return {
      backgroundColor: 'transparent',
      tooltip: {
        formatter: (p: { data: [number, number, number, string, string, string] }) => {
          const [pe, ret, mv, name, industryName, zoneName] = p.data;
          return `${name}<br/>${industryName} / ${zoneName}<br/>PE：${pe.toFixed(2)}<br/>20日：${fmtPct(ret)}<br/>市值：${fmtYi(mv)}`;
        },
      },
      grid: { left: 48, right: 24, top: 20, bottom: 38 },
      xAxis: { name: 'PE TTM', nameTextStyle: { color: '#94a3b8' }, axisLabel: { color: '#94a3b8' }, splitLine: { lineStyle: { color: '#263244' } } },
      yAxis: { name: '20日涨跌', nameTextStyle: { color: '#94a3b8' }, axisLabel: { color: '#94a3b8', formatter: '{value}%' }, splitLine: { lineStyle: { color: '#263244' } } },
      series: [
        {
          type: 'scatter',
          symbolSize: (value: [number, number, number]) => Math.max(8, Math.min(36, Math.sqrt(value[2]) / 2)),
          data: rows.map((item) => [item.pe_ttm, item.ret_20d, item.total_yi, item.name, item.industry, item.valuation_zone]),
          itemStyle: {
            color: (p: { data: [number, number, number, string, string, string] }) => {
              const zoneName = p.data[5];
              if (zoneName === '低估值') return '#22c55e';
              if (zoneName === '合理区') return '#38bdf8';
              if (zoneName === '偏贵') return '#f59e0b';
              return '#ef4444';
            },
            opacity: 0.82,
          },
        },
      ],
    };
  }, [filteredStocks]);

  const groupColumns: ColumnsType<GroupSummary> = [
    {
      title: '估值组',
      dataIndex: 'group',
      width: 190,
      fixed: 'left',
      render: (_, row) => (
        <Button type={row.group === selected?.group ? 'primary' : 'text'} size="small" onClick={() => setSelectedGroup(row.group)}>
          {row.bucket.replace('科技_', '')}_{row.industry}
        </Button>
      ),
    },
    { title: '数量', dataIndex: 'count', width: 70, sorter: (a, b) => a.count - b.count },
    { title: '市值', dataIndex: 'total_mv_yi', width: 100, render: (v: number) => fmtYi(v), sorter: (a, b) => a.total_mv_yi - b.total_mv_yi },
    { title: 'PE中位', dataIndex: 'median_pe_ttm', width: 92, render: (v: number | null) => fmtNumber(v), sorter: (a, b) => (a.median_pe_ttm ?? 0) - (b.median_pe_ttm ?? 0) },
    { title: 'PB中位', dataIndex: 'median_pb', width: 88, render: (v: number | null) => fmtNumber(v), sorter: (a, b) => (a.median_pb ?? 0) - (b.median_pb ?? 0) },
    { title: '20日', dataIndex: 'ret_20d', width: 86, render: (v: number | null) => <Text style={{ color: upDownColor(v) }}>{fmtPct(v)}</Text>, sorter: (a, b) => (a.ret_20d ?? 0) - (b.ret_20d ?? 0) },
    { title: '60日', dataIndex: 'ret_60d', width: 86, render: (v: number | null) => <Text style={{ color: upDownColor(v) }}>{fmtPct(v)}</Text> },
    { title: '估值得分', dataIndex: 'score', width: 120, render: (v: number) => <Progress percent={v} size="small" showInfo={false} strokeColor={v > 70 ? '#22c55e' : v < 35 ? '#ef4444' : '#38bdf8'} /> },
  ];

  const stockColumns: ColumnsType<StockRow> = [
    {
      title: '股票',
      dataIndex: 'name',
      width: 130,
      fixed: 'left',
      render: (name: string, row) => (
        <div>
          <Text strong>{name}</Text>
          <br />
          <Text type="secondary" style={{ fontSize: 11 }}>{row.symbol} / {row.market}</Text>
        </div>
      ),
    },
    { title: '行业', dataIndex: 'industry', width: 86, render: (v: string) => <Tag>{v}</Tag> },
    { title: '市值档', dataIndex: 'market_bucket', width: 124, render: (v: string) => v.replace('科技_', '') },
    { title: '估值区', dataIndex: 'valuation_zone', width: 88, render: (v: string) => <Tag color={zoneColors[v]}>{v}</Tag> },
    { title: '总市值', dataIndex: 'total_yi', width: 92, render: (v: number) => fmtYi(v), sorter: (a, b) => a.total_yi - b.total_yi },
    { title: 'PE', dataIndex: 'pe_ttm', width: 82, render: (v: number | null) => fmtNumber(v), sorter: (a, b) => (a.pe_ttm ?? 0) - (b.pe_ttm ?? 0) },
    { title: 'PB', dataIndex: 'pb', width: 74, render: (v: number | null) => fmtNumber(v), sorter: (a, b) => (a.pb ?? 0) - (b.pb ?? 0) },
    { title: '1日', dataIndex: 'ret_1d', width: 78, render: (v: number | null) => <Text style={{ color: upDownColor(v) }}>{fmtPct(v)}</Text> },
    { title: '5日', dataIndex: 'ret_5d', width: 78, render: (v: number | null) => <Text style={{ color: upDownColor(v) }}>{fmtPct(v)}</Text> },
    { title: '20日', dataIndex: 'ret_20d', width: 82, render: (v: number | null) => <Text style={{ color: upDownColor(v), fontWeight: 700 }}>{fmtPct(v)}</Text>, sorter: (a, b) => (a.ret_20d ?? 0) - (b.ret_20d ?? 0) },
    { title: '60日', dataIndex: 'ret_60d', width: 82, render: (v: number | null) => <Text style={{ color: upDownColor(v) }}>{fmtPct(v)}</Text> },
    { title: '得分', dataIndex: 'valuation_score', width: 86, render: (v: number) => fmtNumber(v, 1), sorter: (a, b) => a.valuation_score - b.valuation_score },
  ];

  if (loading) {
    return <div style={{ padding: 24 }}><Card variant="borderless">正在加载科技股估值体系...</Card></div>;
  }

  if (!data) {
    return <div style={{ padding: 24 }}><Empty description="未找到科技股估值体系数据" /></div>;
  }

  return (
    <div style={{ padding: '20px 0 28px' }}>
      <Row align="middle" justify="space-between" style={{ marginBottom: 14 }}>
        <Col>
          <Space align="center">
            <FundProjectionScreenOutlined style={{ color: '#38bdf8', fontSize: 24 }} />
            <div>
              <Title level={3} style={{ margin: 0 }}>科技股估值体系</Title>
              <Text type="secondary">按千亿市值档和科技行业细分，观察估值、成分股走势和估值分位</Text>
            </div>
          </Space>
        </Col>
        <Col>
          <Space>
            <Tag color="blue">数据日 {data.asOf}</Tag>
            <Tooltip title={data.source}>
              <Button icon={<ReloadOutlined />}>静态快照</Button>
            </Tooltip>
          </Space>
        </Col>
      </Row>

      <Row gutter={12} style={{ marginBottom: 14 }}>
        <Col xs={12} md={8} xl={5}><Card size="small" variant="borderless"><Statistic title="核心科技股票" value={data.universe.stockCount} suffix="只" /></Card></Col>
        <Col xs={12} md={8} xl={5}><Card size="small" variant="borderless"><Statistic title="估值细分组" value={data.universe.groupCount} suffix="组" valueStyle={{ color: '#38bdf8' }} /></Card></Col>
        <Col xs={12} md={8} xl={5}><Card size="small" variant="borderless"><Statistic title="筛选市值" value={totalMv.toFixed(0)} suffix="亿" /></Card></Col>
        <Col xs={12} md={8} xl={4}><Card size="small" variant="borderless"><Statistic title="PE中位数" value={fmtNumber(medianPe)} valueStyle={{ color: '#f59e0b' }} /></Card></Col>
        <Col xs={24} md={8} xl={5}><Card size="small" variant="borderless"><Statistic title="20日等权走势" value={fmtPct(avgRet20)} valueStyle={{ color: upDownColor(avgRet20) }} /></Card></Col>
      </Row>

      <Alert
        showIcon
        type="info"
        message="体系口径"
        description="核心科技行业包含半导体、元器件、通信设备、软件服务、IT设备、互联网、电信运营；估值区间按行业内 PE/PB 分位标注，得分越高代表估值相对不贵且走势更强。"
        style={{ marginBottom: 14, background: '#0f2230', borderColor: '#164e63' }}
      />

      <Row gutter={14}>
        <Col xs={24} xl={5}>
          <Card size="small" title={<Space><SearchOutlined />估值筛选</Space>} variant="borderless" styles={{ body: { padding: 12 } }}>
            <Space direction="vertical" size={10} style={{ width: '100%' }}>
              <Input allowClear placeholder="搜索股票 / 代码" value={query} onChange={(event) => setQuery(event.target.value)} />
              <Select value={bucket} onChange={setBucket} style={{ width: '100%' }} options={['全部', ...bucketOrder].map((item) => ({ label: item.replace('科技_', ''), value: item }))} />
              <Select value={industry} onChange={setIndustry} style={{ width: '100%' }} options={['全部', ...industryOrder].map((item) => ({ label: item, value: item }))} />
              <Radio.Group
                block
                optionType="button"
                value={zone}
                onChange={(event) => setZone(event.target.value)}
                options={['全部', '低估值', '合理区', '偏贵', '高估值'].map((item) => ({ label: item, value: item }))}
              />
              <Select value={metric} onChange={setMetric} style={{ width: '100%' }} options={metricOptions} />
            </Space>
            <div style={{ marginTop: 14, display: 'grid', gap: 8 }}>
              {filteredGroups.slice().sort((a, b) => b.score - a.score).slice(0, 12).map((item) => (
                <button
                  key={item.group}
                  onClick={() => setSelectedGroup(item.group)}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    padding: '10px 11px',
                    borderRadius: 6,
                    border: item.group === selected?.group ? '1px solid #38bdf8' : '1px solid #2a2a3a',
                    background: item.group === selected?.group ? '#123040' : '#1a1a2a',
                    color: '#e5e7eb',
                    cursor: 'pointer',
                  }}
                >
                  <Row justify="space-between" align="middle">
                    <Col>
                      <div style={{ fontWeight: 700 }}>{item.bucket.replace('科技_', '')}_{item.industry}</div>
                      <Text type="secondary" style={{ fontSize: 11 }}>{item.count}只 / PE {fmtNumber(item.median_pe_ttm)}</Text>
                    </Col>
                    <Col style={{ textAlign: 'right' }}>
                      <div style={{ color: upDownColor(item.ret_20d), fontWeight: 800 }}>{fmtPct(item.ret_20d)}</div>
                      <Text style={{ color: '#94a3b8', fontSize: 11 }}>得分 {fmtNumber(item.score, 1)}</Text>
                    </Col>
                  </Row>
                </button>
              ))}
            </div>
          </Card>
        </Col>

        <Col xs={24} xl={12}>
          <Card size="small" title={<Space><AppstoreOutlined />估值矩阵</Space>} variant="borderless" style={{ marginBottom: 12 }}>
            <ReactECharts option={heatmapOption} style={{ height: 342 }} />
          </Card>
          <Card size="small" title={<Space><LineChartOutlined />细分组走势</Space>} variant="borderless" style={{ marginBottom: 12 }}>
            <ReactECharts option={trendOption} style={{ height: 260 }} />
          </Card>
          <Card size="small" title={<Space><BarChartOutlined />估值与走势分布</Space>} variant="borderless">
            <ReactECharts option={scatterOption} style={{ height: 290 }} />
          </Card>
        </Col>

        <Col xs={24} xl={7}>
          <Card
            size="small"
            title={selected ? `${selected.bucket.replace('科技_', '')}_${selected.industry}` : '估值组详情'}
            extra={selected ? <Tag color={selected.score > 70 ? 'green' : selected.score < 35 ? 'red' : 'blue'}>得分 {fmtNumber(selected.score, 1)}</Tag> : null}
            variant="borderless"
            style={{ marginBottom: 12 }}
          >
            {selected ? (
              <Row gutter={[8, 8]}>
                <Col span={8}><Statistic title="成分股" value={selected.count} suffix="只" /></Col>
                <Col span={8}><Statistic title="PE中位" value={fmtNumber(selected.median_pe_ttm)} /></Col>
                <Col span={8}><Statistic title="PB中位" value={fmtNumber(selected.median_pb)} /></Col>
                <Col span={12}><Statistic title="20日走势" value={fmtPct(selected.ret_20d)} valueStyle={{ color: upDownColor(selected.ret_20d) }} /></Col>
                <Col span={12}><Statistic title="总市值" value={fmtYi(selected.total_mv_yi)} /></Col>
              </Row>
            ) : <Empty />}
          </Card>

          <Card size="small" title={<Space><StockOutlined />龙头成分</Space>} variant="borderless" style={{ marginBottom: 12 }}>
            <Space direction="vertical" style={{ width: '100%' }}>
              {(selected?.top_members ?? []).map((item) => (
                <Row key={item.ts_code} align="middle" justify="space-between" style={{ padding: '7px 0', borderBottom: '1px solid #263244' }}>
                  <Col>
                    <Text strong>{item.name}</Text>
                    <br />
                    <Text type="secondary" style={{ fontSize: 11 }}>{item.symbol} / {fmtYi(item.total_yi)}</Text>
                  </Col>
                  <Col style={{ textAlign: 'right' }}>
                    <Tag color={zoneColors[item.valuation_zone]}>{item.valuation_zone}</Tag>
                    <div style={{ color: upDownColor(item.ret_20d), fontWeight: 700 }}>{fmtPct(item.ret_20d)}</div>
                  </Col>
                </Row>
              ))}
            </Space>
          </Card>

          <Card size="small" title="估值组排行" variant="borderless">
            <Table rowKey="group" size="small" columns={groupColumns} dataSource={filteredGroups} pagination={false} scroll={{ x: 850, y: 342 }} />
          </Card>
        </Col>
      </Row>

      <Card size="small" title="成分股估值与走势" variant="borderless" style={{ marginTop: 14 }}>
        <Table
          rowKey="ts_code"
          size="small"
          columns={stockColumns}
          dataSource={filteredStocks}
          pagination={{ pageSize: 30, showSizeChanger: true }}
          scroll={{ x: 1120 }}
        />
      </Card>
    </div>
  );
}
