'use client';

import React, { useEffect, useState } from 'react';
import { Button, Card, Col, Empty, Row, Spin, Tag, Typography } from 'antd';
import ReactECharts from 'echarts-for-react';
import { loadMacroState, MacroState } from '@/lib/macro_state';

const { Title, Text } = Typography;

const STATE_COLORS: Record<string, string> = {
  S1: '#ef4444',
  S2: '#f97316',
  S3: '#eab308',
  S4: '#22c55e',
  S5: '#a855f7',
  S6: '#6b7280',
};

const REGIME_NAMES: Record<string, string> = {
  R1: '复苏',
  R2: '过热',
  R3: '衰退',
  R4: '滞胀',
  R5: '外部冲击',
  R6: '政策观察',
};

const REGIME_COLORS: Record<string, string> = {
  R1: '#22c55e',
  R2: '#ef4444',
  R3: '#eab308',
  R4: '#f97316',
  R5: '#a855f7',
  R6: '#6b7280',
};

const INDICATOR_DEFS = [
  { key: 'pmi_manufacturing', label: 'PMI 制造业', sub: '采购经理指数，荣枯线 50', type: 'pmi', unit: '%' },
  { key: 'cpi_yoy', label: 'CPI 同比', sub: '居民消费价格指数', type: 'cpi', unit: '%' },
  { key: 'ppi_yoy', label: 'PPI 同比', sub: '工业生产者出厂价格指数', type: 'ppi', unit: '%' },
  { key: 'm1_yoy', label: 'M1 同比', sub: '狭义货币供应量增速', type: 'm1', unit: '%' },
  { key: 'm2_yoy', label: 'M2 同比', sub: '广义货币供应量增速', type: 'm2', unit: '%' },
] as const;

const SCORE_DIMENSIONS = [
  { label: '增长', key: 'growth_score' },
  { label: '通胀', key: 'inflation_score' },
  { label: '信用', key: 'credit_score' },
  { label: '流动性', key: 'liquidity_score' },
  { label: '风险偏好', key: 'risk_score' },
] as const;

type IndicatorKey = keyof MacroState['indicators'];
type ScoreKey = keyof MacroState['scores'];
type DimensionDetailInfo = NonNullable<MacroState['dimension_details']>[string];

type MacroEtlRun = {
  run_id: string;
  task_name: string;
  status: string;
  start_time: string;
  end_time: string | null;
  duration_sec: number | null;
  error_message: string | null;
  triggered_by: string;
};

type TsfBacktestData = {
  generated_at: string;
  source_name: string;
  data_range: {
    tsf_start: string;
    tsf_end: string;
    sample_size: number;
  };
  tsf: Array<{ month: string; value: number }>;
  index_series: Array<{ index_code: string; points: Array<{ month: string; value: number }> }>;
  stats: Array<{
    index_code: string;
    factor: string;
    horizon: string;
    sample_size: number;
    corr: number | null;
    spearman: number | null;
    q1_avg: number | null;
    q5_avg: number | null;
    q5_minus_q1: number | null;
    q1_hit: number | null;
    q5_hit: number | null;
  }>;
  tables: string[];
};

const MACRO_ETL_STEPS = [
  { name: 'Collect', detail: 'AkShare monthly macro APIs: PMI, CPI, PPI, TSF, M1/M2' },
  { name: 'Load', detail: 'Append latest source snapshots into ClickHouse ODS macro tables' },
  { name: 'Score', detail: 'Read latest monthly values and compute five macro dimensions' },
  { name: 'Publish', detail: 'Insert ads_macro_state_daily and serve /api/macro-state/latest' },
] as const;

const MACRO_ETL_TABLES = [
  'ods_macro_pmi_monthly',
  'ods_macro_cpi_monthly',
  'ods_macro_ppi_monthly',
  'ods_macro_social_financing_monthly',
  'ods_macro_m2_monthly',
  'ads_macro_state_daily',
] as const;

const VISUAL_INDICATORS: Array<{ key: IndicatorKey; name: string; color: string }> = [
  { key: 'pmi_manufacturing', name: 'PMI', color: '#38bdf8' },
  { key: 'cpi_yoy', name: 'CPI YoY', color: '#f97316' },
  { key: 'ppi_yoy', name: 'PPI YoY', color: '#a855f7' },
  { key: 'm1_yoy', name: 'M1 YoY', color: '#22c55e' },
  { key: 'm2_yoy', name: 'M2 YoY', color: '#eab308' },
  { key: 'social_financing_yoy', name: 'TSF YoY', color: '#ef4444' },
];

function scoreColor(score: number) {
  if (score > 0) return '#22c55e';
  if (score < 0) return '#ef4444';
  return '#6b7280';
}

function formatMonth(month: string) {
  if (!month || month === '-') return '-';
  const match = month.match(/^(\d{4})-(\d{2})$/);
  if (!match) return month;
  return `${match[1]}年${Number(match[2])}月`;
}

function formatDateTime(value: string) {
  if (!value) return '-';
  const date = new Date(value.replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return value;
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日 ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function formatScore(score: number) {
  return score > 0 ? `+${score.toFixed(2)}` : score.toFixed(2);
}

function trendIcon(score: number) {
  if (score > 0) return '▲';
  if (score < 0) return '▼';
  return '●';
}

function indicatorNote(value: number | null, type: string) {
  if (value === null) return '暂无数据';
  if (type === 'pmi') return value >= 50 ? '位于扩张区间' : '位于收缩区间';
  if (type === 'cpi') return value >= 3 ? '通胀偏高' : value >= 0 ? '温和通胀' : '存在通缩压力';
  if (type === 'ppi') return value >= 0 ? '工业价格回升' : '工业价格偏弱';
  if (type === 'm1') return value >= 8 ? '企业活跃度增强' : value >= 0 ? '活跃度一般' : '活跃度偏弱';
  if (type === 'm2') return value >= 10 ? '货币环境偏宽松' : value >= 8 ? '货币环境中性' : '货币环境偏紧';
  return '';
}

function buildScoreRadarOption(data: MacroState) {
  const scores = data.scores;
  return {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'item' },
    radar: {
      radius: '65%',
      indicator: [
        { name: 'Growth', max: 2, min: -2 },
        { name: 'Inflation', max: 2, min: -2 },
        { name: 'Credit', max: 2, min: -2 },
        { name: 'Liquidity', max: 2, min: -2 },
        { name: 'Risk', max: 2, min: -2 },
      ],
      axisName: { color: '#aaa', fontSize: 11 },
      splitLine: { lineStyle: { color: '#333' } },
      splitArea: { areaStyle: { color: ['rgba(255,255,255,0.02)', 'rgba(255,255,255,0.05)'] } },
      axisLine: { lineStyle: { color: '#333' } },
    },
    series: [
      {
        type: 'radar',
        data: [
          {
            value: [
              scores.growth_score,
              scores.inflation_score,
              scores.credit_score,
              scores.liquidity_score,
              scores.risk_score,
            ],
            name: data.state_code,
            areaStyle: { color: 'rgba(56,189,248,0.22)' },
            lineStyle: { color: '#38bdf8', width: 2 },
            itemStyle: { color: '#38bdf8' },
          },
        ],
      },
    ],
  };
}

function buildIndicatorTrendOption(data: MacroState) {
  const dates = Array.from(
    new Set(
      VISUAL_INDICATORS.flatMap((indicator) =>
        (data.history?.[indicator.key] ?? []).map((point) => point.month),
      ),
    ),
  ).sort();

  const series = VISUAL_INDICATORS.map((indicator) => {
    const points = new Map((data.history?.[indicator.key] ?? []).map((point) => [point.month, point.value]));
    return {
      name: indicator.name,
      type: 'line',
      data: dates.map((month) => points.get(month) ?? null),
      symbol: 'none',
      connectNulls: true,
      lineStyle: { width: 1.8, color: indicator.color },
      itemStyle: { color: indicator.color },
    };
  });

  return {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis' },
    legend: {
      type: 'scroll',
      top: 0,
      textStyle: { color: '#aaa', fontSize: 10 },
      data: VISUAL_INDICATORS.map((indicator) => indicator.name),
    },
    grid: { left: 48, right: 18, top: 44, bottom: 42 },
    xAxis: {
      type: 'category',
      data: dates,
      axisLabel: { color: '#888', fontSize: 10 },
      axisLine: { lineStyle: { color: '#333' } },
    },
    yAxis: {
      type: 'value',
      scale: true,
      axisLabel: { color: '#888', fontSize: 10 },
      splitLine: { lineStyle: { color: '#2a2a3e' } },
    },
    dataZoom: [
      { type: 'inside', start: Math.max(0, 100 - Math.round((36 / Math.max(dates.length, 1)) * 100)), end: 100 },
      { type: 'slider', height: 18, bottom: 8, borderColor: '#444', textStyle: { color: '#888' } },
    ],
    series,
  };
}

function buildLatestBarOption(data: MacroState) {
  const values = VISUAL_INDICATORS.map((indicator) => {
    const item = data.indicators[indicator.key];
    return {
      value: item?.value,
      itemStyle: { color: indicator.color },
    };
  });

  return {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    grid: { left: 44, right: 12, top: 18, bottom: 34 },
    xAxis: {
      type: 'category',
      data: VISUAL_INDICATORS.map((indicator) => indicator.name),
      axisLabel: { color: '#aaa', fontSize: 10 },
      axisLine: { lineStyle: { color: '#333' } },
    },
    yAxis: {
      type: 'value',
      scale: true,
      axisLabel: { color: '#888', fontSize: 10 },
      splitLine: { lineStyle: { color: '#2a2a3e' } },
    },
    series: [{ type: 'bar', data: values, barMaxWidth: 28 }],
  };
}

function buildPbcLiquidityOption(data: MacroState) {
  const rows = data.pbc_liquidity_history ?? [];
  const dates = rows.map((row) => row.stat_date);
  const seriesDefs = [
    { key: 'inject_amount_billion', name: '释放 / Injection', color: '#22c55e', type: 'bar' },
    { key: 'maturity_amount_billion', name: '到期 / Maturity', color: '#f97316', type: 'bar' },
    { key: 'net_amount_billion', name: '差额 / Net', color: '#38bdf8', type: 'line' },
    { key: 'reverse_repo_net_billion', name: '逆回购净额 / Reverse repo net', color: '#a855f7', type: 'line' },
  ] as const;

  return {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      valueFormatter: (value: number | string) =>
        typeof value === 'number' ? `${value.toLocaleString()} 亿元 / bn yuan` : value,
    },
    legend: {
      type: 'scroll',
      top: 0,
      textStyle: { color: '#aaa', fontSize: 11 },
      data: seriesDefs.map((item) => item.name),
    },
    grid: { left: 58, right: 24, top: 46, bottom: 58 },
    xAxis: {
      type: 'category',
      data: dates,
      axisLabel: { color: '#888', fontSize: 10 },
      axisLine: { lineStyle: { color: '#333' } },
    },
    yAxis: {
      type: 'value',
      name: '亿元 / bn yuan',
      scale: true,
      axisLabel: { color: '#888', fontSize: 10 },
      splitLine: { lineStyle: { color: '#2a2a3e' } },
    },
    dataZoom: [
      { type: 'inside', start: Math.max(0, 100 - Math.round((260 / Math.max(dates.length, 1)) * 100)), end: 100 },
      { type: 'slider', height: 22, bottom: 18, borderColor: '#444', textStyle: { color: '#888' } },
    ],
    series: seriesDefs.map((item) => ({
      name: item.name,
      type: item.type,
      symbol: item.type === 'line' ? 'none' : undefined,
      barMaxWidth: item.type === 'bar' ? 12 : undefined,
      data: rows.map((row) => row[item.key]),
      lineStyle: { width: 1.8, color: item.color },
      itemStyle: { color: item.color },
    })),
  };
}

function buildStateHistoryOption(data: MacroState) {
  const rows = data.state_history ?? [];
  const codeValue: Record<string, number> = { S1: 6, S2: 5, S3: 4, S4: 3, S5: 2, S6: 1 };
  const dates = rows.map((row) => row.stat_date);

  return {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      formatter: (params: Array<{ dataIndex: number }>) => {
        const row = rows[params[0]?.dataIndex ?? 0];
        return row ? `${row.stat_date}<br/>State: ${row.state_code}` : '';
      },
    },
    grid: { left: 42, right: 12, top: 18, bottom: 34 },
    xAxis: {
      type: 'category',
      data: dates,
      axisLabel: { color: '#888', fontSize: 10 },
      axisLine: { lineStyle: { color: '#333' } },
    },
    yAxis: {
      type: 'value',
      min: 1,
      max: 6,
      interval: 1,
      axisLabel: {
        color: '#888',
        formatter: (value: number) => Object.entries(codeValue).find(([, v]) => v === value)?.[0] ?? '',
      },
      splitLine: { lineStyle: { color: '#2a2a3e' } },
    },
    series: [
      {
        type: 'line',
        step: 'end',
        symbolSize: 8,
        data: rows.map((row) => ({
          value: codeValue[row.state_code] ?? 1,
          itemStyle: { color: STATE_COLORS[row.state_code] ?? '#6b7280' },
        })),
        lineStyle: { color: '#94a3b8', width: 2 },
      },
    ],
  };
}

function buildTsfBacktestOption(data: TsfBacktestData) {
  const months = Array.from(
    new Set([
      ...data.tsf.map((point) => point.month),
      ...data.index_series.flatMap((series) => series.points.map((point) => point.month)),
    ]),
  ).sort();
  const tsfMap = new Map(data.tsf.map((point) => [point.month, point.value]));
  const indexName: Record<string, string> = {
    '000001.SH': '上证综指',
    '000300.SH': '沪深300',
  };
  const series = data.index_series.map((item, index) => {
    const pointMap = new Map(item.points.map((point) => [point.month, point.value]));
    return {
      name: indexName[item.index_code] ?? item.index_code,
      type: 'line',
      yAxisIndex: 0,
      symbol: 'none',
      smooth: false,
      data: months.map((month) => pointMap.get(month) ?? null),
      lineStyle: { width: 2, color: index === 0 ? '#38bdf8' : '#f97316' },
      itemStyle: { color: index === 0 ? '#38bdf8' : '#f97316' },
    };
  });
  series.push({
    name: '社融存量同比',
    type: 'bar',
    yAxisIndex: 1,
    symbol: 'none',
    smooth: false,
    data: months.map((month) => tsfMap.get(month) ?? null),
    lineStyle: { width: 0, color: '#94a3b8' },
    itemStyle: { color: 'rgba(148,163,184,0.42)' },
  });

  return {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis' },
    legend: {
      top: 0,
      textStyle: { color: '#aaa', fontSize: 11 },
    },
    grid: { left: 54, right: 56, top: 42, bottom: 58 },
    xAxis: {
      type: 'category',
      data: months,
      axisLabel: { color: '#888', fontSize: 10 },
      axisLine: { lineStyle: { color: '#333' } },
    },
    yAxis: [
      {
        type: 'value',
        name: '指数归一化',
        axisLabel: { color: '#888', fontSize: 10 },
        splitLine: { lineStyle: { color: '#2a2a3e' } },
      },
      {
        type: 'value',
        name: '社融存量同比 %',
        min: 0,
        axisLabel: { color: '#888', fontSize: 10 },
        splitLine: { show: false },
      },
    ],
    dataZoom: [
      { type: 'inside', start: Math.max(0, 100 - Math.round((84 / Math.max(months.length, 1)) * 100)), end: 100 },
      { type: 'slider', height: 22, bottom: 18, borderColor: '#444', textStyle: { color: '#888' } },
    ],
    series,
  };
}

function buildTsfCorrOption(data: TsfBacktestData) {
  const horizons = ['1m', '3m', '6m', '12m'];
  const codes = ['000001.SH', '000300.SH'];
  const indexName: Record<string, string> = {
    '000001.SH': '上证综指',
    '000300.SH': '沪深300',
  };
  return {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis' },
    legend: { top: 0, textStyle: { color: '#aaa', fontSize: 11 } },
    grid: { left: 48, right: 16, top: 42, bottom: 34 },
    xAxis: {
      type: 'category',
      data: horizons,
      axisLabel: { color: '#aaa' },
      axisLine: { lineStyle: { color: '#333' } },
    },
    yAxis: {
      type: 'value',
      axisLabel: { color: '#888' },
      splitLine: { lineStyle: { color: '#2a2a3e' } },
    },
    series: codes.map((code, index) => ({
      name: indexName[code] ?? code,
      type: 'bar',
      data: horizons.map((horizon) => {
        const item = data.stats.find((row) => row.index_code === code && row.horizon === horizon);
        return item?.corr ?? null;
      }),
      itemStyle: { color: index === 0 ? '#38bdf8' : '#f97316' },
      barMaxWidth: 26,
    })),
  };
}

function buildTsfSpreadOption(data: TsfBacktestData) {
  const rows = data.stats.filter((row) => row.factor === 'tsf_stock_yoy' && row.q5_minus_q1 !== null);
  const indexName: Record<string, string> = {
    '000001.SH': '上证综指',
    '000300.SH': '沪深300',
  };
  return {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      formatter: (params: Array<{ dataIndex: number }>) => {
        const row = rows[params[0]?.dataIndex ?? 0];
        if (!row) return '';
        return `${indexName[row.index_code] ?? row.index_code} ${row.horizon}<br/>Q5-Q1: ${((row.q5_minus_q1 ?? 0) * 100).toFixed(2)} pct`;
      },
    },
    grid: { left: 48, right: 16, top: 24, bottom: 58 },
    xAxis: {
      type: 'category',
      data: rows.map((row) => `${indexName[row.index_code] ?? row.index_code}\n${row.horizon}`),
      axisLabel: { color: '#aaa', fontSize: 10 },
      axisLine: { lineStyle: { color: '#333' } },
    },
    yAxis: {
      type: 'value',
      axisLabel: { color: '#888', formatter: (value: number) => `${value}%` },
      splitLine: { lineStyle: { color: '#2a2a3e' } },
    },
    series: [
      {
        type: 'bar',
        data: rows.map((row) => ({
          value: Number(((row.q5_minus_q1 ?? 0) * 100).toFixed(2)),
          itemStyle: { color: row.index_code === '000001.SH' ? '#38bdf8' : '#f97316' },
        })),
        barMaxWidth: 34,
      },
    ],
  };
}

function HistoryBar({ data, color }: { data: { month: string; value: number }[]; color: string }) {
  if (!data.length) {
    return <div style={{ height: 32, background: '#222', borderRadius: 4 }} />;
  }

  const slice = data.slice(-12);
  const values = slice.map((item) => item.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const height = 32;

  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 2, height }}>
      {slice.map((item) => {
        const barHeight = Math.max(4, ((item.value - min) / range) * (height - 4) + 4);
        return (
          <div
            key={`${item.month}-${item.value}`}
            title={`${item.month}: ${item.value}`}
            style={{
              width: 5,
              height: barHeight,
              background: color,
              opacity: 0.65,
              borderRadius: '2px 2px 0 0',
              flexShrink: 0,
            }}
          />
        );
      })}
    </div>
  );
}

function DimensionDetail({
  dim,
  score,
  components,
}: {
  dim: string;
  score: number;
  components: DimensionDetailInfo['components'];
}) {
  const labels: Record<string, string> = {
    growth: '增长',
    inflation: '通胀',
    credit: '信用',
    liquidity: '流动性',
    risk: '风险偏好',
  };

  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
        <span style={{ fontSize: 12, color: '#888', width: 60 }}>{labels[dim] ?? dim}</span>
        <span style={{ fontSize: 13, fontWeight: 700, color: scoreColor(score) }}>{formatScore(score)}</span>
      </div>
      {components.map((component) => (
        <div
          key={component.indicator}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            paddingLeft: 60,
            fontSize: 11,
            color: '#666',
            marginBottom: 2,
            flexWrap: 'wrap',
          }}
        >
          <span style={{ width: 112 }}>{component.indicator}</span>
          <span>权重 {(component.weight * 100).toFixed(0)}%</span>
          <span>z={component.zscore.toFixed(3)}</span>
          <span style={{ color: scoreColor(component.score), fontWeight: 600 }}>{formatScore(component.score)}</span>
        </div>
      ))}
    </div>
  );
}

export default function MacroStatePage() {
  const [data, setData] = useState<MacroState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [etlRuns, setEtlRuns] = useState<MacroEtlRun[]>([]);
  const [etlLoading, setEtlLoading] = useState(false);
  const [triggerLoading, setTriggerLoading] = useState(false);
  const [tsfBacktest, setTsfBacktest] = useState<TsfBacktestData | null>(null);
  const [tsfBacktestLoading, setTsfBacktestLoading] = useState(false);
  const [tsfBacktestError, setTsfBacktestError] = useState<string | null>(null);

  useEffect(() => {
    loadMacroState()
      .then(setData)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));

    setEtlLoading(true);
    fetch('/api/scheduler/logs?limit=20&layer=MACRO', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : []))
      .then((rows: MacroEtlRun[]) => setEtlRuns(rows.filter((row) => row.task_name === 'macro_refresh')))
      .catch(() => setEtlRuns([]))
      .finally(() => setEtlLoading(false));

    setTsfBacktestLoading(true);
    fetch('/api/macro-state/tsf-backtest', { cache: 'no-store' })
      .then(async (res) => {
        const payload = await res.json();
        if (!res.ok) throw new Error(payload.error ?? `HTTP ${res.status}`);
        return payload as TsfBacktestData;
      })
      .then((payload) => {
        setTsfBacktest(payload);
        setTsfBacktestError(null);
      })
      .catch((err: Error) => setTsfBacktestError(err.message))
      .finally(() => setTsfBacktestLoading(false));
  }, []);

  const runMacroRefresh = async () => {
    setTriggerLoading(true);
    try {
      await fetch('/api/scheduler/job/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ job_id: 'macro_refresh' }),
      });
      const rows = await fetch('/api/scheduler/logs?limit=20&layer=MACRO', { cache: 'no-store' }).then((res) =>
        res.ok ? res.json() : [],
      );
      setEtlRuns((rows as MacroEtlRun[]).filter((row) => row.task_name === 'macro_refresh'));
    } finally {
      setTriggerLoading(false);
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', marginTop: 80 }}>
        <Spin size="large" />
        <div style={{ marginTop: 16, color: '#888' }}>加载宏观状态机数据...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ textAlign: 'center', marginTop: 80, color: '#ef4444' }}>
        数据加载失败：{error}
      </div>
    );
  }

  if (!data) {
    return (
      <div style={{ marginTop: 80 }}>
        <Empty description="暂无宏观状态机数据" />
      </div>
    );
  }

  const stateColor = STATE_COLORS[data.state_code] ?? STATE_COLORS.S6;
  const confidenceColor =
    data.confidence === 'HIGH' ? '#22c55e' : data.confidence === 'MEDIUM' ? '#eab308' : '#ef4444';
  const probabilities = Object.entries(data.regime_probs ?? {}).sort((a, b) => b[1] - a[1]) as [string, number][];
  const topProbability = probabilities[0]?.[1] ?? 1;
  const scoreRadarOption = buildScoreRadarOption(data);
  const indicatorTrendOption = buildIndicatorTrendOption(data);
  const latestBarOption = buildLatestBarOption(data);
  const stateHistoryOption = buildStateHistoryOption(data);
  const pbcLiquidityOption = buildPbcLiquidityOption(data);
  const tsfBacktestOption = tsfBacktest ? buildTsfBacktestOption(tsfBacktest) : null;
  const tsfCorrOption = tsfBacktest ? buildTsfCorrOption(tsfBacktest) : null;
  const tsfSpreadOption = tsfBacktest ? buildTsfSpreadOption(tsfBacktest) : null;

  return (
    <div style={{ padding: 0 }}>
      <div
        style={{
          marginBottom: 16,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div>
          <Title level={4} style={{ margin: 0 }}>
            <span style={{ color: stateColor, fontSize: 20 }}>{data.state_code}</span>{' '}
            {data.state_name}
          </Title>
          <Text type="secondary" style={{ fontSize: 12 }}>
            宏观状态机 · 日频刷新
          </Text>
        </div>
        <div style={{ textAlign: 'right' }}>
          <Tag color={confidenceColor} style={{ fontSize: 12 }}>
            {data.confidence}
          </Tag>
          <div style={{ fontSize: 11, color: '#666', marginTop: 4 }}>置信度</div>
        </div>
      </div>

      <Card
        size="small"
        style={{ background: '#1a1a2e', border: `1px solid ${stateColor}40`, marginBottom: 16 }}
        styles={{ body: { padding: '16px 20px' } }}
      >
        <Row gutter={16} align="middle">
          <Col xs={24} md={4}>
            <div style={{ textAlign: 'center' }}>
              <div
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 12,
                  background: stateColor,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 22,
                  fontWeight: 700,
                  color: '#fff',
                  margin: '0 auto',
                }}
              >
                {data.state_code}
              </div>
              <Text style={{ fontSize: 11, color: '#888', marginTop: 6, display: 'block' }}>
                {data.state_name}
              </Text>
            </div>
          </Col>
          <Col xs={24} md={15}>
            <Text style={{ fontSize: 13, color: '#ccc', lineHeight: 1.8 }}>
              <span style={{ color: '#888' }}>A股启示：</span>
              {data.equity_implication}
            </Text>
            <div style={{ marginTop: 8 }}>
              <Text style={{ fontSize: 11, color: '#666' }}>
                更新时间：{formatDateTime(data.generated_at)} · 统计日期：{data.stat_date}
              </Text>
            </div>
          </Col>
          <Col xs={24} md={5}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-end' }}>
              {data.transition_flag ? (
                <Tag color="orange" style={{ fontSize: 11, marginInlineEnd: 0 }}>
                  状态切换中
                </Tag>
              ) : null}
              {data.scoring_engine_version ? (
                <Text style={{ fontSize: 10, color: '#444' }}>{data.scoring_engine_version}</Text>
              ) : null}
            </div>
          </Col>
        </Row>
      </Card>

      <Card
        title="宏观状态机 ETL 计划"
        size="small"
        variant="borderless"
        style={{ background: '#141420', marginBottom: 16 }}
        styles={{ body: { padding: '14px 18px' } }}
        extra={
          <Button size="small" loading={triggerLoading} onClick={runMacroRefresh}>
            立即刷新
          </Button>
        }
      >
        <Row gutter={[16, 12]}>
          <Col xs={24} lg={8}>
            <div style={{ fontSize: 12, color: '#888', marginBottom: 8 }}>调度策略</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, color: '#ccc' }}>
              <div>
                <Tag color="cyan" style={{ marginInlineEnd: 8 }}>job_id</Tag>
                macro_refresh
              </div>
              <div>
                <Tag color="blue" style={{ marginInlineEnd: 8 }}>cron</Tag>
                工作日 09:20-18:20 每小时
              </div>
              <div>
                <Tag color="green" style={{ marginInlineEnd: 8 }}>source</Tag>
                {'AkShare -> ClickHouse -> 页面 API'}
              </div>
              <div style={{ color: '#666', marginTop: 4 }}>
                月度宏观指标按数据源发布节奏刷新，当前页面展示 ClickHouse 中可获得的最新月份。
              </div>
            </div>
          </Col>
          <Col xs={24} lg={8}>
            <div style={{ fontSize: 12, color: '#888', marginBottom: 8 }}>执行链路</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {MACRO_ETL_STEPS.map((step, index) => (
                <div key={step.name} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                  <div
                    style={{
                      width: 20,
                      height: 20,
                      borderRadius: 10,
                      background: '#243447',
                      color: '#93c5fd',
                      textAlign: 'center',
                      lineHeight: '20px',
                      fontSize: 11,
                      flexShrink: 0,
                    }}
                  >
                    {index + 1}
                  </div>
                  <div>
                    <div style={{ fontSize: 12, color: '#e0e0e0', fontWeight: 600 }}>{step.name}</div>
                    <div style={{ fontSize: 11, color: '#777' }}>{step.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          </Col>
          <Col xs={24} lg={8}>
            <div style={{ fontSize: 12, color: '#888', marginBottom: 8 }}>最近运行</div>
            {etlLoading ? (
              <Spin size="small" />
            ) : etlRuns.length ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {etlRuns.slice(0, 3).map((run) => {
                  const statusColor =
                    run.status === 'SUCCESS' ? 'green' : run.status === 'FAILED' ? 'red' : run.status === 'RUNNING' ? 'blue' : 'default';
                  return (
                    <div key={run.run_id} style={{ fontSize: 11, color: '#777' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <Tag color={statusColor} style={{ marginInlineEnd: 0 }}>{run.status}</Tag>
                        <span>{formatDateTime(run.start_time)}</span>
                      </div>
                      <div style={{ marginTop: 3 }}>
                        {run.triggered_by}
                        {run.duration_sec !== null ? ` · ${run.duration_sec.toFixed(1)}s` : ''}
                      </div>
                      {run.error_message ? <div style={{ color: '#ef4444', marginTop: 3 }}>{run.error_message}</div> : null}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div style={{ fontSize: 12, color: '#666' }}>暂无 macro_refresh 调度日志</div>
            )}
          </Col>
          <Col span={24}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', paddingTop: 4 }}>
              {MACRO_ETL_TABLES.map((table) => (
                <Tag key={table} color="default" style={{ marginInlineEnd: 0 }}>{table}</Tag>
              ))}
            </div>
          </Col>
        </Row>
      </Card>

      <Card
        title="央行流动性日度扫描 / PBC Liquidity Daily"
        size="small"
        variant="borderless"
        style={{ background: '#141420', marginBottom: 16 }}
        styles={{ body: { padding: '14px 18px' } }}
      >
        {data.pbc_liquidity ? (
          <>
            <Row gutter={[12, 12]} style={{ marginBottom: 12 }}>
              {[
                { label: '释放 / Injection', value: data.pbc_liquidity.inject_amount_billion, color: '#22c55e' },
                { label: '到期 / Maturity', value: data.pbc_liquidity.maturity_amount_billion, color: '#f97316' },
                { label: '差额 / Net', value: data.pbc_liquidity.net_amount_billion, color: data.pbc_liquidity.net_amount_billion >= 0 ? '#22c55e' : '#ef4444' },
                { label: '逆回购净额 / Reverse repo net', value: data.pbc_liquidity.reverse_repo_net_billion, color: '#38bdf8' },
                { label: 'MLF 净额 / MLF net', value: data.pbc_liquidity.mlf_net_billion, color: '#a855f7' },
                { label: '国债净额 / Treasury net', value: data.pbc_liquidity.treasury_net_billion, color: '#eab308' },
              ].map((item) => (
                <Col xs={12} md={8} xl={4} key={item.label}>
                  <div style={{ background: '#1a1a2e', padding: '10px 12px', borderRadius: 6 }}>
                    <div style={{ fontSize: 11, color: '#777', marginBottom: 6 }}>{item.label}</div>
                    <div style={{ fontSize: 20, fontWeight: 800, color: item.color, fontVariantNumeric: 'tabular-nums' }}>
                      {Number(item.value ?? 0).toLocaleString()}
                      <span style={{ fontSize: 11, color: '#777', marginLeft: 4 }}>亿元 / bn yuan</span>
                    </div>
                  </div>
                </Col>
              ))}
            </Row>
            <div style={{ overflowX: 'auto', marginBottom: 12 }}>
              <div style={{ minWidth: 960 }}>
                <ReactECharts option={pbcLiquidityOption} style={{ height: 320 }} />
              </div>
            </div>
            <div style={{ marginBottom: 12, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <Tag
                color={
                  data.pbc_liquidity.liquidity_alert_level === 'red'
                    ? 'red'
                    : data.pbc_liquidity.liquidity_alert_level === 'green'
                      ? 'green'
                      : data.pbc_liquidity.liquidity_alert_level === 'yellow'
                        ? 'orange'
                        : 'default'
                }
              >
                {data.pbc_liquidity.liquidity_alert_level}
              </Tag>
              <span style={{ fontSize: 12, color: '#ccc' }}>
                警示 / Alert: {data.pbc_liquidity.liquidity_alert_text}
              </span>
              <span style={{ fontSize: 11, color: '#666' }}>
                日期 / Date={data.pbc_liquidity.stat_date}, 来源 / Sources={data.pbc_liquidity.source_count},
                历史 / History={(data.pbc_liquidity_history ?? []).length} days
              </span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {data.pbc_liquidity.operations.length ? (
                data.pbc_liquidity.operations.map((row) => (
                  <div
                    key={`${row.source_url}-${row.tool_type}`}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '120px 1fr 120px',
                      gap: 10,
                      alignItems: 'center',
                      borderTop: '1px solid #242436',
                      paddingTop: 8,
                      fontSize: 12,
                    }}
                  >
                    <div>
                      <Tag color={row.net_amount_billion >= 0 ? 'green' : 'red'} style={{ marginInlineEnd: 0 }}>
                        {row.tool_type}
                      </Tag>
                    </div>
                    <a href={row.source_url} target="_blank" rel="noreferrer" style={{ color: '#93c5fd' }}>
                      原文 / Source: {row.trade_date} {row.operation_direction} {row.tool_type}
                      {row.term_days ? ` ${row.term_days}D` : ''}
                    </a>
                    <div style={{ textAlign: 'right', color: row.net_amount_billion >= 0 ? '#22c55e' : '#ef4444' }}>
                      差额 / net {Number(row.net_amount_billion).toLocaleString()}
                    </div>
                  </div>
                ))
              ) : (
                <div style={{ fontSize: 12, color: '#666' }}>No operation detail rows for the latest PBC liquidity date.</div>
              )}
            </div>
          </>
        ) : (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No PBC liquidity data yet" />
        )}
      </Card>

      <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
        <Col xs={24} lg={9}>
          <Card
            title="五维评分雷达"
            size="small"
            variant="borderless"
            style={{ background: '#1a1a2e' }}
            styles={{ body: { padding: '8px 12px' } }}
          >
            <ReactECharts option={scoreRadarOption} style={{ height: 280 }} />
          </Card>
        </Col>
        <Col xs={24} lg={15}>
          <Card
            title="宏观指标历史趋势"
            size="small"
            variant="borderless"
            style={{ background: '#1a1a2e' }}
            styles={{ body: { padding: '8px 12px' } }}
          >
            <ReactECharts option={indicatorTrendOption} style={{ height: 280 }} />
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card
            title="最新指标对比"
            size="small"
            variant="borderless"
            style={{ background: '#1a1a2e' }}
            styles={{ body: { padding: '8px 12px' } }}
          >
            <ReactECharts option={latestBarOption} style={{ height: 240 }} />
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card
            title="状态历史轨迹"
            size="small"
            variant="borderless"
            style={{ background: '#1a1a2e' }}
            styles={{ body: { padding: '8px 12px' } }}
          >
            <ReactECharts option={stateHistoryOption} style={{ height: 240 }} />
          </Card>
        </Col>
      </Row>

      <Card
        title="社融存量同比与大盘关系回测"
        size="small"
        variant="borderless"
        style={{ background: '#141420', marginBottom: 16 }}
        styles={{ body: { padding: '12px 16px' } }}
      >
        {tsfBacktestLoading ? (
          <div style={{ textAlign: 'center', padding: 36 }}>
            <Spin />
            <div style={{ marginTop: 10, color: '#777', fontSize: 12 }}>同步 ClickHouse 并计算回测...</div>
          </div>
        ) : tsfBacktestError ? (
          <div style={{ color: '#ef4444', fontSize: 12 }}>社融存量同比回测加载失败：{tsfBacktestError}</div>
        ) : tsfBacktest && tsfBacktestOption && tsfCorrOption && tsfSpreadOption ? (
          <>
            <div style={{ overflowX: 'auto', paddingBottom: 8 }}>
              <div style={{ minWidth: 1120 }}>
                <ReactECharts option={tsfBacktestOption} style={{ height: 360 }} />
              </div>
            </div>
            <Row gutter={[12, 12]} style={{ marginTop: 8 }}>
              <Col xs={24} lg={12}>
                <ReactECharts option={tsfCorrOption} style={{ height: 260 }} />
              </Col>
              <Col xs={24} lg={12}>
                <div style={{ overflowX: 'auto' }}>
                  <div style={{ minWidth: 620 }}>
                    <ReactECharts option={tsfSpreadOption} style={{ height: 260 }} />
                  </div>
                </div>
              </Col>
            </Row>
            <div style={{ marginTop: 10, fontSize: 11, color: '#666', lineHeight: 1.9 }}>
              <div>
                口径：社融使用“社会融资规模存量同比增速”，大盘使用上证综指与沪深300月末收盘价。页面触发
                <span style={{ color: '#999' }}> /api/macro-state/tsf-backtest </span>
                后，原始序列、月度回测明细和统计结果都会写入 ClickHouse。
              </div>
              <div>
                数据区间：{tsfBacktest.data_range.tsf_start} 至 {tsfBacktest.data_range.tsf_end}；
                有效回测样本 {tsfBacktest.data_range.sample_size} 条。相关性柱越高，说明该社融信号对对应期限收益解释力越强；Q5-Q1 表示高社融组相对低社融组的未来收益差。
              </div>
              <div>
                写入表：{tsfBacktest.tables.join(' / ')}
              </div>
            </div>
          </>
        ) : (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无社融存量同比回测数据" />
        )}
      </Card>

      <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
        {INDICATOR_DEFS.map((indicator) => {
          const indicatorData = data.indicators[indicator.key as IndicatorKey];
          const value = indicatorData?.value ?? null;
          const month = indicatorData?.month ?? '-';
          const score = indicatorData?.score ?? 0;
          const note = indicatorNote(value, indicator.type);
          const color = scoreColor(score);
          const displayValue =
            value === null || value === undefined ? '--' : value.toFixed(2).replace(/\.?0+$/, '');

          return (
            <Col span={24} key={indicator.key}>
              <Card
                size="small"
                variant="borderless"
                style={{ background: '#1a1a2e' }}
                styles={{ body: { padding: '12px 16px' } }}
              >
                <Row gutter={12} align="middle">
                  <Col xs={24} md={8}>
                    <div style={{ fontSize: 14, fontWeight: 600, color: '#e0e0e0' }}>{indicator.label}</div>
                    <div style={{ fontSize: 11, color: '#666', marginTop: 2 }}>{indicator.sub}</div>
                    <div style={{ fontSize: 10, color, marginTop: 4 }}>{note}</div>
                  </Col>
                  <Col xs={12} md={6} style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: 11, color: '#555' }}>最新月份</div>
                    <div style={{ fontSize: 12, color: '#888', marginTop: 2 }}>{formatMonth(month)}</div>
                  </Col>
                  <Col xs={12} md={6} style={{ textAlign: 'right' }}>
                    <div
                      style={{
                        fontSize: 26,
                        fontWeight: 800,
                        color: '#e0e0e0',
                        lineHeight: 1,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {displayValue}
                      {indicator.unit ? (
                        <span style={{ fontSize: 13, fontWeight: 400, color: '#888', marginLeft: 2 }}>
                          {indicator.unit}
                        </span>
                      ) : null}
                    </div>
                    <div style={{ fontSize: 11, color, marginTop: 4, fontWeight: 600 }}>
                      {trendIcon(score)} 得分 {formatScore(score)}
                    </div>
                  </Col>
                  <Col xs={24} md={4}>
                    <HistoryBar
                      data={data.history?.[indicator.key as IndicatorKey] ?? []}
                      color={color}
                    />
                  </Col>
                </Row>
              </Card>
            </Col>
          );
        })}

        {data.indicators.social_financing_yoy.value === null ? (
          <Col span={24}>
            <Card
              size="small"
              variant="borderless"
              style={{ background: '#1a1a2e', border: '1px dashed #333' }}
              styles={{ body: { padding: '12px 16px' } }}
            >
              <div style={{ textAlign: 'center', color: '#555', fontSize: 13 }}>
                社融同比当前不可用，页面已按缺失值处理。
                <br />
                <span style={{ fontSize: 11 }}>待数据源补齐后，信用维度会自动恢复完整展示。</span>
              </div>
            </Card>
          </Col>
        ) : null}
      </Row>

      <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
        <Col xs={24} lg={14}>
          <Card
            title="五维综合评分"
            size="small"
            variant="borderless"
            style={{ background: '#1a1a2e' }}
            styles={{ body: { padding: '12px 20px' } }}
          >
            {SCORE_DIMENSIONS.map((dimension) => {
              const score = data.scores[dimension.key as ScoreKey] ?? 0;
              const color = scoreColor(score);
              const leftWidth = score < 0 ? (Math.abs(score) / 2) * 50 : 0;
              const rightWidth = score > 0 ? (score / 2) * 50 : 0;

              return (
                <div key={dimension.key} style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
                  <div style={{ width: 72, fontSize: 12, color: '#888', textAlign: 'right' }}>{dimension.label}</div>
                  <div style={{ flex: 1, position: 'relative', height: 8, background: '#2a2a3e', borderRadius: 9999 }}>
                    {score < 0 ? (
                      <div
                        style={{
                          position: 'absolute',
                          right: '50%',
                          height: '100%',
                          background: '#ef4444',
                          borderRadius: 9999,
                          width: `${leftWidth}%`,
                        }}
                      />
                    ) : null}
                    {score > 0 ? (
                      <div
                        style={{
                          position: 'absolute',
                          left: '50%',
                          height: '100%',
                          background: '#22c55e',
                          borderRadius: 9999,
                          width: `${rightWidth}%`,
                        }}
                      />
                    ) : null}
                    <div style={{ position: 'absolute', left: '50%', top: -2, bottom: -2, width: 1, background: '#444' }} />
                  </div>
                  <div style={{ width: 40, textAlign: 'right', fontSize: 13, fontWeight: 700, color }}>
                    {formatScore(score)}
                  </div>
                </div>
              );
            })}
            <div style={{ display: 'flex', justifyContent: 'space-between', paddingLeft: 84, fontSize: 10, color: '#444' }}>
              <span>-2 收缩</span>
              <span>0 中性</span>
              <span>+2 扩张</span>
            </div>
          </Card>
        </Col>

        <Col xs={24} lg={10}>
          <Card
            title="Regime 概率分布"
            size="small"
            variant="borderless"
            style={{ background: '#1a1a2e' }}
            styles={{ body: { padding: '12px 16px' } }}
          >
            {probabilities.length ? (
              probabilities.map(([regime, probability]) => {
                const isTop = probability === topProbability;
                const color = REGIME_COLORS[regime] ?? '#6b7280';
                const width = topProbability > 0 ? (probability / (topProbability * 1.2)) * 100 : 0;

                return (
                  <div key={regime} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <div
                      style={{
                        width: 88,
                        fontSize: 11,
                        fontWeight: isTop ? 700 : 400,
                        color: isTop ? color : '#888',
                      }}
                    >
                      {regime} {REGIME_NAMES[regime] ?? regime}
                    </div>
                    <div style={{ flex: 1, background: '#2a2a3e', borderRadius: 9999, height: 6, overflow: 'hidden' }}>
                      <div
                        style={{
                          height: '100%',
                          background: isTop ? color : '#4a4a6a',
                          borderRadius: 9999,
                          width: `${width}%`,
                        }}
                      />
                    </div>
                    <div
                      style={{
                        width: 40,
                        textAlign: 'right',
                        fontSize: 11,
                        fontWeight: isTop ? 700 : 400,
                        color: isTop ? color : '#666',
                      }}
                    >
                      {probability.toFixed(1)}%
                    </div>
                  </div>
                );
              })
            ) : (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无 Regime 概率数据" />
            )}
          </Card>
        </Col>
      </Row>

      {data.dimension_details && Object.keys(data.dimension_details).length ? (
        <Card
          title="维度打分详情"
          size="small"
          variant="borderless"
          style={{ background: '#1a1a2e', marginBottom: 16 }}
          styles={{ body: { padding: '12px 20px' } }}
        >
          {Object.entries(data.dimension_details).map(([dimension, info]) => (
            <DimensionDetail
              key={dimension}
              dim={dimension}
              score={info.score ?? 0}
              components={info.components ?? []}
            />
          ))}
        </Card>
      ) : null}

      <Card
        size="small"
        variant="borderless"
        style={{ background: '#141420', marginBottom: 16 }}
        styles={{ body: { padding: '12px 16px' } }}
      >
        <div style={{ fontSize: 11, color: '#555', lineHeight: 2.2 }}>
          <div>
            <span style={{ color: '#444' }}>数据来源：</span>
            akshare → ClickHouse indicators
          </div>
          <div>
            <span style={{ color: '#444' }}>页面生成：</span>
            {formatDateTime(data.generated_at)}
          </div>
          <div>
            <span style={{ color: '#444' }}>各指标月份：</span>
            <span style={{ color: '#666' }}>
              PMI {data.indicators.pmi_manufacturing.month} · CPI {data.indicators.cpi_yoy.month} · PPI{' '}
              {data.indicators.ppi_yoy.month} · M1 {data.indicators.m1_yoy.month} · M2 {data.indicators.m2_yoy.month}
            </span>
          </div>
        </div>
      </Card>
    </div>
  );
}
