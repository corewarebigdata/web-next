'use client';

import React, { useEffect, useState, useMemo } from 'react';
import {
  Typography,
  Card,
  Tabs,
  Row,
  Col,
  Tag,
  Table,
  Slider,
  Spin,
  message,
} from 'antd';
import ReactECharts from 'echarts-for-react';
import {
  REGIME_COLOR,
  REGIME_LABEL,
  FEATURE_NAMES,
  FEATURE_MAX,
} from '@/lib/constants';
import type { ColumnsType } from 'antd/es/table';

const { Title, Text } = Typography;

/* ── 类型定义 ─────────────────────────────────────────── */
interface RegimeRow {
  trade_date: string;
  market_regime: string;
  raw_regime?: string;
  regime_days?: number;
  regime_reason?: string;
  f01_rise_pct?: number;
  f02_limit_up?: number;
  f03_limit_down?: number;
  f04_amount_bn?: number;
  f05_amount_ratio?: number;
  f07_mfi_avg?: number;
}

type FeatureRow = Record<string, number | string>;

/* ── 工具函数 ─────────────────────────────────────────── */
const n = (v: unknown): number | null => {
  if (v == null) return null;
  const f = Number(v);
  return isNaN(f) ? null : f;
};

const norm = (val: number | null, max: number): number => {
  if (val == null || max <= 0) return 0;
  return Math.min(100, (val / max) * 100);
};

const DAYS_OPTIONS: Record<number, string> = { 30: '30日', 60: '60日', 120: '120日', 250: '250日' };

/* ════════════════════════════════════════════════════════ */
/* 主页面                                                   */
/* ════════════════════════════════════════════════════════ */
export default function MarketPage() {
  const [regime, setRegime] = useState<RegimeRow | null>(null);
  const [envHistory, setEnvHistory] = useState<RegimeRow[]>([]);
  const [features, setFeatures] = useState<FeatureRow[]>([]);
  const [featLatest, setFeatLatest] = useState<FeatureRow | null>(null);
  const [nDays, setNDays] = useState(120);
  const [loading, setLoading] = useState(true);

  /* 加载数据 */
  useEffect(() => {
    setLoading(true);
    Promise.all([
      fetch('/api/market/regime').then((r) => r.json()),
      fetch(`/api/market/env-history?days=${nDays}`).then((r) => r.json()),
      fetch(`/api/market/features?days=${nDays}`).then((r) => r.json()),
      fetch('/api/market/features-latest').then((r) => r.json()),
    ])
      .then(([reg, env, feat, latest]) => {
        setRegime(reg);
        setEnvHistory(env);
        setFeatures(feat);
        setFeatLatest(latest);
      })
      .catch(() => message.error('加载市场数据失败'))
      .finally(() => setLoading(false));
  }, [nDays]);

  if (loading) return <Spin size="large" style={{ marginTop: 100 }} />;

  const cur = regime?.market_regime ?? 'RANGE';
  const label = REGIME_LABEL[cur] ?? cur;
  const color = REGIME_COLOR[cur] ?? '#888';

  return (
    <div>
      {/* 状态卡片 */}
      <Card
        variant="borderless"
        style={{
          marginBottom: 20,
          background: `linear-gradient(135deg, ${color}11, ${color}22)`,
          border: `1.5px solid ${color}`,
        }}
      >
        <Row gutter={24} align="middle">
          <Col>
            <Text type="secondary" style={{ fontSize: 12 }}>当前市场状态</Text>
            <div style={{ fontSize: 36, fontWeight: 900, color, letterSpacing: 2 }}>{label}</div>
          </Col>
          <Col style={{ borderLeft: '1px solid #333', paddingLeft: 20 }}>
            <Text type="secondary" style={{ fontSize: 12 }}>持续天数</Text>
            <div style={{ fontSize: 28, fontWeight: 700, color: '#eee' }}>
              {regime?.regime_days ?? 0}
              <span style={{ fontSize: 14, color: '#666' }}> 天</span>
            </div>
          </Col>
          <Col flex={1} style={{ borderLeft: '1px solid #333', paddingLeft: 20 }}>
            <Text type="secondary" style={{ fontSize: 12 }}>触发原因</Text>
            <div style={{ fontSize: 13, color: '#ccc', marginTop: 4 }}>
              {regime?.regime_reason || '—'}
            </div>
          </Col>
          <Col style={{ textAlign: 'right' }}>
            <Text type="secondary" style={{ fontSize: 12 }}>数据日期</Text>
            <div style={{ fontSize: 14, color: '#aaa' }}>{regime?.trade_date ?? ''}</div>
          </Col>
        </Row>
      </Card>

      {/* 时间范围选择器 */}
      <Row style={{ marginBottom: 16 }} align="middle" gutter={12}>
        <Col><Text type="secondary">时间范围：</Text></Col>
        <Col span={6}>
          <Slider
            min={30}
            max={250}
            step={null}
            marks={{ 30: '30日', 60: '60日', 120: '120日', 250: '250日' }}
            value={nDays}
            onChange={(v) => setNDays(v)}
          />
        </Col>
      </Row>

      <Tabs
        items={[
          {
            key: 'machine',
            label: '状态机',
            children: <StateMachineTab envHistory={envHistory} />,
          },
          {
            key: 'features',
            label: '特征面板',
            children: <FeaturePanel features={features} featLatest={featLatest} />,
          },
          {
            key: 'rules',
            label: '规则说明',
            children: <RulesTab />,
          },
        ]}
      />
    </div>
  );
}

/* ════════════════════════════════════════════════════════ */
/* TAB 1: 状态机                                            */
/* ════════════════════════════════════════════════════════ */
function StateMachineTab({ envHistory }: { envHistory: RegimeRow[] }) {
  const sorted = useMemo(
    () => [...envHistory].sort((a, b) => a.trade_date.localeCompare(b.trade_date)),
    [envHistory],
  );

  if (sorted.length === 0) return <Text type="secondary">无市场状态数据</Text>;

  /* 状态时间线 */
  const timelineOption = useMemo(() => {
    const dates = sorted.map((r) => r.trade_date);
    const data = sorted.map((r) => ({
      value: 1,
      itemStyle: { color: REGIME_COLOR[r.market_regime] ?? '#888' },
    }));
    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      grid: { left: '5%', right: '3%', top: '8%', bottom: '15%' },
      xAxis: {
        type: 'category',
        data: dates,
        axisLabel: { color: '#888', fontSize: 9, rotate: 30 },
      },
      yAxis: { type: 'value', show: false, max: 1 },
      series: [{ type: 'bar', data, barMaxWidth: 8, itemStyle: { borderRadius: [2, 2, 0, 0] } }],
    };
  }, [sorted]);

  /* F01/F07 叠加图 */
  const overlayOption = useMemo(() => {
    const dates = sorted.map((r) => r.trade_date);
    const f01 = sorted.map((r) => n(r.f01_rise_pct));
    const f07 = sorted.map((r) => n(r.f07_mfi_avg));

    // 色带
    const markAreas: unknown[][] = [];
    let i = 0;
    while (i < sorted.length) {
      const regime = sorted[i].market_regime;
      const start = sorted[i].trade_date;
      let j = i;
      while (j < sorted.length && sorted[j].market_regime === regime) j++;
      const end = sorted[j - 1].trade_date;
      const c = REGIME_COLOR[regime] ?? '#888';
      markAreas.push([
        { xAxis: start, itemStyle: { color: c, opacity: 0.12 } },
        { xAxis: end },
      ]);
      i = j;
    }

    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis' },
      legend: {
        data: ['F01 上涨比例', 'F07 MFI均值'],
        textStyle: { color: '#aaa' },
        top: '2%',
      },
      grid: { left: '8%', right: '8%', top: '12%', bottom: '15%' },
      xAxis: {
        type: 'category',
        data: dates,
        axisLabel: { color: '#888', fontSize: 9, rotate: 30 },
      },
      yAxis: [
        {
          type: 'value', name: 'F01', nameTextStyle: { color: '#888' },
          axisLabel: { color: '#888' }, splitLine: { lineStyle: { color: '#2a2a2a' } },
          min: 0, max: 1,
        },
        {
          type: 'value', name: 'F07', nameTextStyle: { color: '#888' },
          axisLabel: { color: '#888' }, splitLine: { show: false },
        },
      ],
      series: [
        {
          name: 'F01 上涨比例', type: 'line', data: f01, yAxisIndex: 0,
          lineStyle: { color: '#4fc3f7', width: 1.5 }, symbol: 'none',
          markArea: { silent: true, data: markAreas },
          markLine: {
            silent: true,
            data: [
              { yAxis: 0.30, lineStyle: { color: '#f44336', type: 'dashed', width: 1 },
                label: { show: true, formatter: 'RISK阈值0.30', color: '#f44336', fontSize: 9 } },
              { yAxis: 0.60, lineStyle: { color: '#4caf50', type: 'dashed', width: 1 },
                label: { show: true, formatter: 'TREND阈值0.60', color: '#4caf50', fontSize: 9 } },
            ],
          },
        },
        {
          name: 'F07 MFI均值', type: 'line', data: f07, yAxisIndex: 1,
          lineStyle: { color: '#ff9800', width: 1.5 }, symbol: 'none',
        },
      ],
    };
  }, [sorted]);

  /* 指标卡片 */
  const latest = sorted[sorted.length - 1];
  const metrics = [
    { label: 'F01 上涨比例', value: `${((n(latest.f01_rise_pct) ?? 0) * 100).toFixed(0)}%` },
    { label: 'F02 涨停数', value: `${Math.round(n(latest.f02_limit_up) ?? 0)}` },
    { label: 'F03 跌停数', value: `${Math.round(n(latest.f03_limit_down) ?? 0)}` },
    { label: 'F04 成交额', value: `${(n(latest.f04_amount_bn) ?? 0).toFixed(0)}亿` },
    { label: 'F05 量比', value: `${(n(latest.f05_amount_ratio) ?? 0).toFixed(2)}` },
    { label: 'F07 MFI均值', value: `${(n(latest.f07_mfi_avg) ?? 0).toFixed(2)}` },
  ];

  /* 状态转换历史 */
  const transitions = [...sorted]
    .reverse()
    .filter((r) => r.regime_days === 1)
    .slice(0, 20);

  const transCols: ColumnsType<RegimeRow> = [
    { title: '日期', dataIndex: 'trade_date', key: 'trade_date', width: 120 },
    {
      title: '状态',
      dataIndex: 'market_regime',
      key: 'market_regime',
      width: 100,
      render: (v: string) => <Tag color={REGIME_COLOR[v]}>{REGIME_LABEL[v] ?? v}</Tag>,
    },
    { title: '原始状态', dataIndex: 'raw_regime', key: 'raw_regime', width: 100 },
    { title: '触发原因', dataIndex: 'regime_reason', key: 'regime_reason', ellipsis: true },
  ];

  return (
    <div>
      <Title level={5}>状态时间线</Title>
      <ReactECharts option={timelineOption} style={{ height: 120 }} />

      <Title level={5} style={{ marginTop: 16 }}>关键特征叠加</Title>
      <Text type="secondary" style={{ fontSize: 12 }}>
        F01 上涨股比例（左轴）& F07 市场MFI均值（右轴），背景色带 = 市场状态
      </Text>
      <ReactECharts option={overlayOption} style={{ height: 350 }} />

      <Row gutter={12} style={{ marginTop: 16 }}>
        {metrics.map((m) => (
          <Col key={m.label} span={4}>
            <Card variant="borderless" size="small" style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 22, fontWeight: 700, color: '#eee' }}>{m.value}</div>
              <div style={{ fontSize: 11, color: '#888', marginTop: 2 }}>{m.label}</div>
            </Card>
          </Col>
        ))}
      </Row>

      <Title level={5} style={{ marginTop: 24 }}>状态转换历史</Title>
      {transitions.length > 0 ? (
        <Table
          dataSource={transitions}
          columns={transCols}
          rowKey="trade_date"
          pagination={false}
          size="small"
        />
      ) : (
        <Text type="secondary">所选时间范围内无状态转换</Text>
      )}
    </div>
  );
}

/* ════════════════════════════════════════════════════════ */
/* TAB 2: 特征面板                                          */
/* ════════════════════════════════════════════════════════ */
function FeaturePanel({
  features,
  featLatest,
}: {
  features: FeatureRow[];
  featLatest: FeatureRow | null;
}) {
  const sorted = useMemo(
    () => [...features].sort((a, b) => String(a.trade_date).localeCompare(String(b.trade_date))),
    [features],
  );

  const featureCols = Object.keys(FEATURE_NAMES);
  const featureLabels = Object.values(FEATURE_NAMES);

  /* 雷达图 */
  const radarOption = useMemo(() => {
    if (!featLatest) return {};
    const indicators = featureCols.map((col) => ({
      name: FEATURE_NAMES[col],
      max: 100,
    }));
    const values = featureCols.map((col) =>
      Math.round(norm(n(featLatest[col]), FEATURE_MAX[col] ?? 1) * 10) / 10,
    );
    return {
      backgroundColor: 'transparent',
      tooltip: {},
      radar: {
        indicator: indicators,
        shape: 'polygon',
        radius: '65%',
        axisName: { color: '#aaa', fontSize: 11 },
        splitArea: { areaStyle: { color: ['#1a1a2a', '#141414'] } },
        axisLine: { lineStyle: { color: '#333' } },
        splitLine: { lineStyle: { color: '#333' } },
      },
      series: [{
        type: 'radar',
        data: [{
          value: values,
          name: '当日特征',
          areaStyle: { color: 'rgba(79,195,247,0.3)' },
          lineStyle: { color: '#4fc3f7', width: 2 },
          itemStyle: { color: '#4fc3f7' },
        }],
      }],
    };
  }, [featLatest]);

  /* 热力图 */
  const heatmapOption = useMemo(() => {
    const rows = sorted.slice(-40);
    const dates = rows.map((r) => String(r.trade_date));
    const data: [number, number, number][] = [];
    rows.forEach((row, yIdx) => {
      featureCols.forEach((col, xIdx) => {
        const val = norm(n(row[col]), FEATURE_MAX[col] ?? 1);
        data.push([xIdx, yIdx, Math.round(val * 10) / 10]);
      });
    });
    return {
      backgroundColor: 'transparent',
      tooltip: { position: 'top' },
      grid: { left: '12%', right: '8%', top: '5%', bottom: '18%' },
      xAxis: {
        type: 'category',
        data: featureLabels,
        axisLabel: { color: '#aaa', fontSize: 10, rotate: 35 },
        splitArea: { show: true, areaStyle: { color: ['#1a1a1a', '#141414'] } },
      },
      yAxis: {
        type: 'category',
        data: dates,
        axisLabel: { color: '#888', fontSize: 9 },
        splitArea: { show: true, areaStyle: { color: ['#1a1a1a', '#141414'] } },
      },
      visualMap: {
        min: 0, max: 100, calculable: true,
        orient: 'horizontal', left: 'center', bottom: '2%',
        inRange: { color: ['#1a1a2a', '#2196f3', '#4caf50', '#ff9800', '#f44336'] },
        textStyle: { color: '#aaa' },
      },
      series: [{
        type: 'heatmap',
        data,
        emphasis: { itemStyle: { shadowBlur: 10, shadowColor: 'rgba(0,0,0,0.5)' } },
      }],
    };
  }, [sorted]);

  /* 迷你趋势图 */
  const sparklineOptions = useMemo(() => {
    return featureCols.map((col) => {
      const dates = sorted.map((r) => String(r.trade_date));
      const vals = sorted.map((r) => n(r[col]));
      return {
        col,
        label: FEATURE_NAMES[col],
        option: {
          backgroundColor: '#1a1a2a',
          title: {
            text: FEATURE_NAMES[col],
            textStyle: { color: '#aaa', fontSize: 12 },
            left: '5%',
            top: '5%',
          },
          grid: { left: '10%', right: '5%', top: '28%', bottom: '15%' },
          tooltip: { trigger: 'axis' },
          xAxis: { type: 'category', data: dates, show: false },
          yAxis: { type: 'value', scale: true, show: false },
          series: [{
            type: 'line',
            data: vals,
            areaStyle: { opacity: 0.15, color: '#4fc3f7' },
            lineStyle: { color: '#4fc3f7', width: 1.2 },
            symbol: 'none',
          }],
        },
      };
    });
  }, [sorted]);

  if (!featLatest) return <Text type="secondary">无市场特征数据</Text>;

  return (
    <div>
      <Row gutter={16}>
        <Col span={10}>
          <Title level={5}>当日特征雷达</Title>
          <Text type="secondary" style={{ fontSize: 12 }}>
            数据日期: {String(featLatest.trade_date ?? '')}
          </Text>
          <ReactECharts option={radarOption} style={{ height: 380 }} />
        </Col>
        <Col span={14}>
          <Title level={5}>特征热力图</Title>
          <Text type="secondary" style={{ fontSize: 12 }}>颜色越深 = 特征值越高（归一化后）</Text>
          <ReactECharts
            option={heatmapOption}
            style={{ height: Math.max(300, Math.min(40, sorted.length) * 12 + 80) }}
          />
        </Col>
      </Row>

      <Title level={5} style={{ marginTop: 24 }}>各特征趋势</Title>
      <Row gutter={[12, 12]}>
        {sparklineOptions.map((s) => (
          <Col key={s.col} span={8}>
            <ReactECharts option={s.option} style={{ height: 120 }} />
          </Col>
        ))}
      </Row>
    </div>
  );
}

/* ════════════════════════════════════════════════════════ */
/* TAB 3: 规则说明                                          */
/* ════════════════════════════════════════════════════════ */

const ruleCardStyle: React.CSSProperties = {
  background: '#1a1a2a',
  border: '1px solid #2a2a3a',
  borderRadius: 10,
  padding: '16px 20px',
  marginBottom: 10,
};

function RulesTab() {
  return (
    <div>
      <Title level={5}>市场状态分类规则</Title>

      <div style={ruleCardStyle}>
        <div style={{ fontSize: 14, fontWeight: 700, color: '#f44336', marginBottom: 8 }}>
          RISK 风险市（优先级最高）
        </div>
        <div style={{ fontSize: 12, color: '#bbb' }}>满足以下任一条件即进入 RISK：</div>
        <div style={{ fontSize: 12, color: '#bbb', marginLeft: 16 }}>- F03 跌停数 &gt;= 80</div>
        <div style={{ fontSize: 12, color: '#bbb', marginLeft: 16 }}>- F01 上涨股比例 &lt;= 0.30</div>
        <div style={{ fontSize: 12, color: '#bbb', marginLeft: 16 }}>- F12 5日均上涨比例 &lt;= 0.35</div>
      </div>

      <div style={ruleCardStyle}>
        <div style={{ fontSize: 14, fontWeight: 700, color: '#4caf50', marginBottom: 8 }}>
          TREND 趋势市
        </div>
        <div style={{ fontSize: 12, color: '#bbb' }}>需同时满足以下全部条件：</div>
        <div style={{ fontSize: 12, color: '#bbb', marginLeft: 16 }}>- F01 上涨股比例 &gt;= 0.60</div>
        <div style={{ fontSize: 12, color: '#bbb', marginLeft: 16 }}>- F02 涨停数 &gt;= 50</div>
        <div style={{ fontSize: 12, color: '#bbb', marginLeft: 16 }}>- F05 量比 &gt;= 1.20</div>
        <div style={{ fontSize: 12, color: '#bbb', marginLeft: 16 }}>- F06 主力净流入股比例 &gt;= 0.55</div>
        <div style={{ fontSize: 12, color: '#bbb', marginLeft: 16 }}>- F07 市场MFI均值 &gt;= 3.0</div>
      </div>

      <div style={ruleCardStyle}>
        <div style={{ fontSize: 14, fontWeight: 700, color: '#2196f3', marginBottom: 8 }}>
          RANGE 震荡市（默认）
        </div>
        <div style={{ fontSize: 12, color: '#bbb' }}>既不满足 RISK 也不满足 TREND 时，归类为 RANGE</div>
      </div>

      <div style={ruleCardStyle}>
        <div style={{ fontSize: 14, fontWeight: 700, color: '#ff9800', marginBottom: 8 }}>
          滞后保护机制
        </div>
        <div style={{ fontSize: 12, color: '#bbb' }}>状态切换需连续 2 天满足新状态条件才生效，防止单日异常导致频繁切换</div>
        <div style={{ fontSize: 12, color: '#bbb' }}>当前状态持续天数记录在 regime_days 字段中</div>
      </div>

      <Title level={5} style={{ marginTop: 24 }}>策略响应规则</Title>

      <div style={ruleCardStyle}>
        <div style={{ fontSize: 14, fontWeight: 700, color: '#eee', marginBottom: 8 }}>持仓规模</div>
        <div style={{ fontSize: 12, color: '#bbb', marginLeft: 16 }}>- TREND：最多持仓 8 只，入场阈值 2.5 分</div>
        <div style={{ fontSize: 12, color: '#bbb', marginLeft: 16 }}>- RANGE：最多持仓 5 只，入场阈值 3.0 分</div>
        <div style={{ fontSize: 12, color: '#bbb', marginLeft: 16 }}>- RISK：立即清仓，0 只持仓</div>
      </div>

      <div style={ruleCardStyle}>
        <div style={{ fontSize: 14, fontWeight: 700, color: '#eee', marginBottom: 8 }}>调仓频率</div>
        <div style={{ fontSize: 12, color: '#bbb', marginLeft: 16 }}>- 常规调仓：周频（每周最后一个交易日）</div>
        <div style={{ fontSize: 12, color: '#bbb', marginLeft: 16 }}>- RISK 清仓：立即执行（不等周频）</div>
        <div style={{ fontSize: 12, color: '#bbb', marginLeft: 16 }}>- 最短持仓：5 个交易日</div>
        <div style={{ fontSize: 12, color: '#bbb', marginLeft: 16 }}>- 替换门槛：新股得分 &gt;= 最低持仓股得分 + 2.0</div>
      </div>
    </div>
  );
}
