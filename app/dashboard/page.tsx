'use client';

import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  Typography,
  Card,
  Row,
  Col,
  Slider,
  DatePicker,
  Select,
  Spin,
  message,
  Statistic,
  Row as AntRow,
  Tag,
  Table,
  Space,
  Button,
  Segmented,
  Tooltip,
  Progress,
} from 'antd';
import {
  ReloadOutlined,
  ArrowUpOutlined,
  ArrowDownOutlined,
  FireOutlined,
  MoneyCollectOutlined,
  ThunderboltOutlined,
  BlockOutlined,
  StarOutlined,
} from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';
import dayjs from 'dayjs';
import type { ColumnsType } from 'antd/es/table';
import { REGIME_COLOR, REGIME_LABEL, COLOR_UP, COLOR_DOWN } from '@/lib/constants';

const { Title, Text, Paragraph } = Typography;

/** 颜色方案 */
const COLORS = {
  a1: '#4fc3f7', // MFI主力资金 - 蓝
  a2: '#81d4fa', // RFI散户资金 - 浅蓝
  a3: '#29b6f6', // 持续流入 - 深蓝
  b1: '#ffb74d', // 动量20日 - 橙
  b2: '#ffa726', // 均线多头 - 深橙
  b3: '#ff9800', // 相对强度 - 橙
  b4: '#fb8c00', // 涨停累计 - 深橙
  c1: '#ce93d8', // 板块资金 - 紫
  c3: '#ba68c8', // 板块扩散 - 深紫
  c4: '#ab47bc', // 板块动量 - 紫
  market: '#4caf50',
};

/** 因子配置（key 与 /api/factor/market-overview 返回字段一致） */
const FACTOR_CONFIG = {
  capital: {
    label: '资金因子',
    icon: <MoneyCollectOutlined />,
    items: [
      { key: 'avg_a1', label: 'A1 MFI主力%', color: COLORS.a1 },
      { key: 'avg_a2', label: 'A2 RFI散户%', color: COLORS.a2 },
      { key: 'avg_a3', label: 'A3 持续流入', color: COLORS.a3 },
      { key: 'avg_a4', label: 'A4 量价背离', color: COLORS.market },
    ],
  },
  momentum: {
    label: '动量因子',
    icon: <ThunderboltOutlined />,
    items: [
      { key: 'avg_b1', label: 'B1 20日动量', color: COLORS.b1 },
      { key: 'avg_b2', label: 'B2 均线多头', color: COLORS.b2 },
      { key: 'avg_b3', label: 'B3 相对强度', color: COLORS.b3 },
      { key: 'avg_b4', label: 'B4 涨停累计', color: COLORS.b4 },
    ],
  },
  sector: {
    label: '板块因子',
    icon: <BlockOutlined />,
    items: [
      { key: 'avg_c1', label: 'C1 板块资金', color: COLORS.c1 },
      { key: 'avg_c3', label: 'C3 板块扩散', color: COLORS.c3 },
      { key: 'avg_c4', label: 'C4 板块动量', color: COLORS.c4 },
    ],
  },
};

interface MarketOverview {
  regime_dist: { regime: string; cnt: number; pct: number }[];
  capital_factors: {
    date: string;
    avg_a1: number;
    avg_a2: number;
    avg_a3: number;
    avg_a4: number;
  }[];
  momentum_factors: {
    date: string;
    avg_b1: number;
    avg_b2: number;
    avg_b3: number;
    avg_b4: number;
  }[];
  sector_factors: {
    date: string;
    avg_c1: number;
    avg_c3: number;
    avg_c4: number;
  }[];
  candidate_stats: {
    date: string;
    pool_count: number;
    avg_score: number;
    top_score: number;
  }[];
  latest_regime: {
    date: string;
    regime: string;
    reason: string;
    f01: number;
    f02: number;
    f07: number;
  } | null;
  market_activity: {
    date: string;
    total_amount: number;
    rise_pct: number;
    limit_up: number;
    limit_down: number;
  }[];
  sector_top5: { sector_code: string; avg_c1: number }[];
}

interface TopStock {
  ts_code: string;
  stock_name: string;
  composite_score: number;
  a1_mfi_pct: number;
  a1_score: number;
  a2_score: number;
  a3_score: number;
  a4_score: number;
  b1_score: number;
  b2_score: number;
  b3_score: number;
  b4_score: number;
  c1_score: number;
  c3_score: number;
  c4_score: number;
  b1_momentum_20d: number;
  sector_code: string;
  sector_name: string;
  close_qfq: number;
}

export default function DashboardPage() {
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<MarketOverview | null>(null);
  const [topStocks, setTopStocks] = useState<TopStock[]>([]);
  const [dateRange, setDateRange] = useState<[string, string]>([
    dayjs().subtract(30, 'day').format('YYYY-MM-DD'),
    dayjs().format('YYYY-MM-DD'),
  ]);
  const [factorView, setFactorView] = useState<'capital' | 'momentum' | 'sector'>('capital');

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [overviewRes, stocksRes] = await Promise.all([
        fetch(`/api/factor/market-overview?start=${dateRange[0]}&end=${dateRange[1]}`),
        fetch(`/api/factor/top-stocks?limit=30`),
      ]);

      if (!overviewRes.ok) {
        throw new Error(`市场概览加载失败 (${overviewRes.status})`);
      }
      if (!stocksRes.ok) {
        throw new Error(`候选股加载失败 (${stocksRes.status})`);
      }

      const overviewData = await overviewRes.json();
      const stocksData = await stocksRes.json();

      if (overviewData.error) {
        throw new Error(overviewData.error);
      }
      if (stocksData.error) {
        throw new Error(stocksData.error);
      }

      setOverview(overviewData);
      setTopStocks(stocksData);
    } catch (e) {
      message.error(`数据加载失败: ${e}`);
      setOverview(null);
      setTopStocks([]);
    } finally {
      setLoading(false);
    }
  }, [dateRange]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  /** 生成因子趋势图配置 */
  const factorChartOption = useMemo(() => {
    if (!overview) return {};
    const data = overview.capital_factors;
    if (factorView === 'capital') {
      return generateFactorChart(data, FACTOR_CONFIG.capital.items, 'capital');
    } else if (factorView === 'momentum') {
      return generateFactorChart(overview.momentum_factors, FACTOR_CONFIG.momentum.items, 'momentum');
    } else {
      return generateFactorChart(overview.sector_factors, FACTOR_CONFIG.sector.items, 'sector');
    }
  }, [overview, factorView]);

  /** 生成市场活跃度图 */
  const marketActivityOption = useMemo(() => {
    if (!overview?.market_activity) return {};
    const data = overview.market_activity;
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis' },
      legend: {
        data: ['成交额(亿)', '上涨比例%'],
        textStyle: { color: '#aaa' },
        top: '2%',
      },
      grid: { left: '8%', right: '8%', top: '15%', bottom: '12%' },
      xAxis: {
        type: 'category',
        data: data.map((d) => d.date),
        axisLabel: { color: '#888', fontSize: 10, rotate: 30 },
      },
      yAxis: [
        {
          type: 'value',
          name: '成交额',
          nameTextStyle: { color: '#888' },
          axisLabel: { color: '#888' },
          splitLine: { lineStyle: { color: '#2a2a2a' } },
        },
        {
          type: 'value',
          name: '上涨比例',
          nameTextStyle: { color: '#888' },
          axisLabel: { color: '#888' },
          splitLine: { show: false },
          min: 0,
          max: 100,
        },
      ],
      series: [
        {
          name: '成交额(亿)',
          type: 'bar',
          data: data.map((d) => ({
            value: d.total_amount,
            itemStyle: { color: '#4fc3f7', opacity: 0.7 },
          })),
          yAxisIndex: 0,
        },
        {
          name: '上涨比例%',
          type: 'line',
          data: data.map((d) => d.rise_pct),
          lineStyle: { color: '#4caf50', width: 2 },
          itemStyle: { color: '#4caf50' },
          yAxisIndex: 1,
          smooth: true,
        },
      ],
    };
  }, [overview]);

  /** 生成候选池统计图 */
  const candidateChartOption = useMemo(() => {
    if (!overview?.candidate_stats) return {};
    const data = overview.candidate_stats;
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis' },
      legend: {
        data: ['候选池数量', '平均评分', '最高评分'],
        textStyle: { color: '#aaa' },
        top: '2%',
      },
      grid: { left: '8%', right: '8%', top: '15%', bottom: '12%' },
      xAxis: {
        type: 'category',
        data: data.map((d) => d.date),
        axisLabel: { color: '#888', fontSize: 10, rotate: 30 },
      },
      yAxis: [
        { type: 'value', name: '数量', axisLabel: { color: '#888' }, splitLine: { lineStyle: { color: '#2a2a2a' } } },
        { type: 'value', name: '评分', axisLabel: { color: '#888' }, splitLine: { show: false }, min: 0, max: 5 },
      ],
      series: [
        {
          name: '候选池数量',
          type: 'bar',
          data: data.map((d) => d.pool_count),
          itemStyle: { color: '#7c4dff', opacity: 0.7 },
        },
        {
          name: '平均评分',
          type: 'line',
          data: data.map((d) => d.avg_score),
          lineStyle: { color: '#ffb74d', width: 2 },
          itemStyle: { color: '#ffb74d' },
          smooth: true,
        },
        {
          name: '最高评分',
          type: 'line',
          data: data.map((d) => d.top_score),
          lineStyle: { color: '#ff9800', width: 2, type: 'dashed' },
          itemStyle: { color: '#ff9800' },
          smooth: true,
        },
      ],
    };
  }, [overview]);

  /** 生成TOP20股票因子热力图 */
  const topStocksHeatmapOption = useMemo(() => {
    if (!topStocks || topStocks.length === 0) return {};
    const factorKeys = ['a1_score', 'a2_score', 'a3_score', 'b1_score', 'b2_score', 'b3_score'];
    const factorLabels = ['A1', 'A2', 'A3', 'B1', 'B2', 'B3'];
    
    const data: [number, number, number][] = [];
    const stocks = topStocks.slice(0, 20);
    for (let yIdx = 0; yIdx < stocks.length; yIdx++) {
      const stock = stocks[yIdx] as unknown as Record<string, number>;
      for (let xIdx = 0; xIdx < factorKeys.length; xIdx++) {
        const f = factorKeys[xIdx];
        const val = Number(stock[f]) || 0;
        data.push([xIdx, yIdx, val]);
      }
    }

    return {
      backgroundColor: 'transparent',
      tooltip: { position: 'top' as const },
      grid: { left: '12%', right: '8%', top: '5%', bottom: '15%' },
      xAxis: {
        type: 'category',
        data: factorLabels,
        axisLabel: { color: '#aaa', fontSize: 11 },
        splitArea: { show: true, areaStyle: { color: ['#1a1a1a', '#141414'] } },
      },
      yAxis: {
        type: 'category',
        data: topStocks.slice(0, 20).map((s) => s.stock_name || s.ts_code),
        axisLabel: { color: '#888', fontSize: 10 },
        splitArea: { show: true, areaStyle: { color: ['#1a1a1a', '#141414'] } },
      },
      visualMap: {
        min: -5, max: 10, calculable: true,
        orient: 'horizontal', left: 'center', bottom: '2%',
        inRange: { color: ['#f44336', '#ff9800', '#4caf50', '#2196f3'] },
        textStyle: { color: '#aaa' },
      },
      series: [{
        type: 'heatmap',
        data,
        emphasis: { itemStyle: { shadowBlur: 10, shadowColor: 'rgba(0,0,0,0.5)' } },
        label: { show: true, fontSize: 9, color: '#fff' },
      }],
    };
  }, [topStocks]);

  /** 涨跌分布图 */
  const riseFallOption = useMemo(() => {
    if (!overview?.market_activity) return {};
    const data = overview.market_activity.slice(-14);
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis' },
      grid: { left: '8%', right: '8%', top: '10%', bottom: '15%' },
      xAxis: {
        type: 'category',
        data: data.map((d) => String(d.date).slice(5)),
        axisLabel: { color: '#888', fontSize: 10, rotate: 30 },
      },
      yAxis: { type: 'value', axisLabel: { color: '#888' }, splitLine: { lineStyle: { color: '#2a2a2a' } } },
      series: [
        {
          name: '涨停',
          type: 'bar',
          stack: 'total',
          data: data.map((d) => d.limit_up),
          itemStyle: { color: '#f44336', opacity: 0.8 },
        },
        {
          name: '跌停',
          type: 'bar',
          stack: 'total',
          data: data.map((d) => -d.limit_down),
          itemStyle: { color: '#4caf50', opacity: 0.8 },
        },
      ],
    };
  }, [overview]);

  const topStockColumns: ColumnsType<TopStock> = [
    { title: '股票', dataIndex: 'stock_name', key: 'stock_name', width: 80, 
      render: (name, record) => <Text strong style={{ fontSize: 12 }}>{name || record.ts_code}</Text> },
    { title: '评分', dataIndex: 'composite_score', key: 'composite_score', width: 60,
      render: (v) => <Text strong color={v >= 4 ? '#4caf50' : v >= 3 ? '#ff9800' : '#f44336'}>{v}</Text> },
    { title: 'A1', dataIndex: 'a1_score', key: 'a1', width: 40, render: (v) => <Text style={{ color: COLORS.a1, fontSize: 11 }}>{v}</Text> },
    { title: 'A2', dataIndex: 'a2_score', key: 'a2', width: 40, render: (v) => <Text style={{ color: COLORS.a2, fontSize: 11 }}>{v}</Text> },
    { title: 'A3', dataIndex: 'a3_score', key: 'a3', width: 40, render: (v) => <Text style={{ color: COLORS.a3, fontSize: 11 }}>{v}</Text> },
    { title: 'B1', dataIndex: 'b1_score', key: 'b1', width: 40, render: (v) => <Text style={{ color: COLORS.b1, fontSize: 11 }}>{v}</Text> },
    { title: 'B2', dataIndex: 'b2_score', key: 'b2', width: 40, render: (v) => <Text style={{ color: COLORS.b2, fontSize: 11 }}>{v}</Text> },
    { title: 'B3', dataIndex: 'b3_score', key: 'b3', width: 40, render: (v) => <Text style={{ color: COLORS.b3, fontSize: 11 }}>{v}</Text> },
    { title: 'C1', dataIndex: 'sector_code', key: 'c1', width: 70, render: (v) => <Tag style={{ fontSize: 10 }}>{v}</Tag> },
  ];

  if (loading && !overview) return <Spin size="large" style={{ marginTop: 100, display: 'block', textAlign: 'center' }} />;

  return (
    <div style={{ padding: 0 }}>
      {/* 页面标题和工具栏 */}
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <Title level={4} style={{ marginBottom: 4 }}>
            <StarOutlined style={{ marginRight: 8 }} />
            量化因子决策台
          </Title>
          <Text type="secondary">资金因子 · 动量因子 · 板块因子 · 候选池</Text>
        </div>
        <Space>
          <DatePicker.RangePicker
            value={[dayjs(dateRange[0]), dayjs(dateRange[1])]}
            onChange={(dates) => {
              if (dates && dates[0] && dates[1]) {
                setDateRange([dates[0].format('YYYY-MM-DD'), dates[1].format('YYYY-MM-DD')]);
              }
            }}
            style={{ width: 260 }}
          />
          <Button icon={<ReloadOutlined />} onClick={fetchData}>
            刷新
          </Button>
        </Space>
      </div>

      {/* 市场状态概览卡片 */}
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={4}>
          <Card variant="borderless" size="small" style={{ background: '#1a1a2e', textAlign: 'center' }}>
            <Statistic
              title={<Text type="secondary" style={{ fontSize: 11 }}>市场状态</Text>}
              value={overview?.latest_regime?.regime || 'N/A'}
              valueStyle={{ 
                color: REGIME_COLOR[overview?.latest_regime?.regime || 'RANGE'], 
                fontSize: 24,
                fontWeight: 900 
              }}
              suffix={<Text type="secondary" style={{ fontSize: 11 }}>第{overview?.latest_regime ? 1 : 0}天</Text>}
            />
            <Text type="secondary" style={{ fontSize: 10 }}>
              {overview?.latest_regime?.date || '-'}
            </Text>
          </Card>
        </Col>
        <Col span={4}>
          <Card variant="borderless" size="small" style={{ background: '#1a1a2e', textAlign: 'center' }}>
            <Statistic
              title={<Text type="secondary" style={{ fontSize: 11 }}>上涨比例</Text>}
              value={`${((overview?.latest_regime?.f01 || 0) * 100).toFixed(0)}%`}
              valueStyle={{ color: '#4fc3f7', fontSize: 24 }}
            />
            <Text type="secondary" style={{ fontSize: 10 }}>F01 指标</Text>
          </Card>
        </Col>
        <Col span={4}>
          <Card variant="borderless" size="small" style={{ background: '#1a1a2e', textAlign: 'center' }}>
            <Statistic
              title={<Text type="secondary" style={{ fontSize: 11 }}>涨停数</Text>}
              value={overview?.latest_regime?.f02 || 0}
              valueStyle={{ color: '#f44336', fontSize: 24 }}
            />
            <Text type="secondary" style={{ fontSize: 10 }}>F02 指标</Text>
          </Card>
        </Col>
        <Col span={4}>
          <Card variant="borderless" size="small" style={{ background: '#1a1a2e', textAlign: 'center' }}>
            <Statistic
              title={<Text type="secondary" style={{ fontSize: 11 }}>市场MFI</Text>}
              value={(overview?.latest_regime?.f07 || 0).toFixed(2)}
              valueStyle={{ color: '#ff9800', fontSize: 24 }}
            />
            <Text type="secondary" style={{ fontSize: 10 }}>F07 指标</Text>
          </Card>
        </Col>
        <Col span={4}>
          <Card variant="borderless" size="small" style={{ background: '#1a1a2e', textAlign: 'center' }}>
            <Statistic
              title={<Text type="secondary" style={{ fontSize: 11 }}>候选池</Text>}
              value={overview?.candidate_stats?.slice(-1)[0]?.pool_count || 0}
              valueStyle={{ color: '#7c4dff', fontSize: 24 }}
            />
            <Text type="secondary" style={{ fontSize: 10 }}>今日候选数</Text>
          </Card>
        </Col>
        <Col span={4}>
          <Card variant="borderless" size="small" style={{ background: '#1a1a2e', textAlign: 'center' }}>
            <Statistic
              title={<Text type="secondary" style={{ fontSize: 11 }}>最强板块</Text>}
              value={overview?.sector_top5?.[0]?.sector_code || '-'}
              valueStyle={{ color: '#ce93d8', fontSize: 18 }}
            />
            <Text type="secondary" style={{ fontSize: 10 }}>C1最强</Text>
          </Card>
        </Col>
      </Row>

      {/* 状态分布和时间范围 */}
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={8}>
          <Card variant="borderless" size="small" title="市场状态分布" style={{ background: '#1a1a2e', height: 120 }}>
            {overview?.regime_dist?.map((r) => (
              <div key={r.regime} style={{ display: 'flex', alignItems: 'center', marginBottom: 4 }}>
                <Text style={{ width: 60, color: REGIME_COLOR[r.regime] }}>{REGIME_LABEL[r.regime]}</Text>
                <Progress
                  percent={r.pct}
                  size="small"
                  strokeColor={REGIME_COLOR[r.regime]}
                  trailColor="#333"
                  showInfo={false}
                  style={{ flex: 1, marginRight: 8 }}
                />
                <Text type="secondary" style={{ fontSize: 11 }}>{r.pct}%</Text>
              </div>
            ))}
          </Card>
        </Col>
        <Col span={16}>
          <Card variant="borderless" size="small" title="时间范围" style={{ background: '#1a1a2e', height: 120 }}>
            <Slider
              range
              min={0}
              max={90}
              value={[0, 30]}
              onChange={(val) => {
                const end = dayjs();
                const start = dayjs().subtract(val[1], 'day');
                const s2 = dayjs().subtract(val[0], 'day');
                setDateRange([s2.format('YYYY-MM-DD'), end.format('YYYY-MM-DD')]);
              }}
              marks={{ 0: '90天前', 30: '60天前', 60: '30天前', 90: '今天' }}
              tooltip={{ formatter: (v) => `${v}天` }}
            />
            <Text type="secondary" style={{ fontSize: 11 }}>
              当前: {dateRange[0]} ~ {dateRange[1]} (拖动滑块选择时间范围)
            </Text>
          </Card>
        </Col>
      </Row>

      {/* 因子趋势图 */}
      <Card
        title={
          <Space>
            <Segmented
              options={[
                { label: '资金因子', value: 'capital' },
                { label: '动量因子', value: 'momentum' },
                { label: '板块因子', value: 'sector' },
              ]}
              value={factorView}
              onChange={(v) => setFactorView(v as typeof factorView)}
              size="small"
            />
          </Space>
        }
        variant="borderless"
        style={{ marginBottom: 16 }}
      >
        <ReactECharts option={factorChartOption} style={{ height: 350 }} />
      </Card>

      {/* 市场活跃度和候选池统计 */}
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={12}>
          <Card variant="borderless" size="small" title="市场活跃度 (成交额 & 上涨比例)">
            <ReactECharts option={marketActivityOption} style={{ height: 280 }} />
          </Card>
        </Col>
        <Col span={12}>
          <Card variant="borderless" size="small" title="候选池统计">
            <ReactECharts option={candidateChartOption} style={{ height: 280 }} />
          </Card>
        </Col>
      </Row>

      {/* 涨跌分布和TOP20热力图 */}
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={8}>
          <Card variant="borderless" size="small" title="涨跌停分布 (近14日)">
            <ReactECharts option={riseFallOption} style={{ height: 300 }} />
          </Card>
        </Col>
        <Col span={16}>
          <Card variant="borderless" size="small" title="TOP20 候选股因子热力图">
            <ReactECharts option={topStocksHeatmapOption} style={{ height: 300 }} />
          </Card>
        </Col>
      </Row>

      {/* TOP20 候选池明细表 */}
      <Card variant="borderless" size="small" title="TOP20 候选池明细">
        <Table
          dataSource={topStocks.slice(0, 20)}
          columns={topStockColumns}
          rowKey="ts_code"
          pagination={false}
          size="small"
          scroll={{ y: 400 }}
        />
      </Card>
    </div>
  );
}

/** 生成因子趋势图配置 */
function generateFactorChart(
  data: Record<string, any>[],
  items: { key: string; label: string; color: string }[],
  type: 'capital' | 'momentum' | 'sector'
) {
  if (!data || data.length === 0) return {};

  const dates = data.map((d) => d.date);

  const series = items.map((item) => ({
    name: item.label,
    type: 'line' as const,
    data: data.map((d) => d[item.key] || 0),
    lineStyle: { color: item.color, width: 2 },
    itemStyle: { color: item.color },
    smooth: true,
    symbol: 'none',
  }));

  return {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'cross' },
    },
    legend: {
      data: items.map((i) => i.label),
      textStyle: { color: '#aaa' },
      top: '2%',
    },
    grid: { left: '8%', right: '8%', top: '15%', bottom: '12%' },
    xAxis: {
      type: 'category',
      data: dates,
      axisLabel: { color: '#888', fontSize: 10, rotate: 30 },
    },
    yAxis: {
      type: 'value',
      axisLabel: { color: '#888' },
      splitLine: { lineStyle: { color: '#2a2a2a' } },
    },
    series,
  };
}
