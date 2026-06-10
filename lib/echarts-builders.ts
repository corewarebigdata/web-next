/**
 * ECharts option 构建器
 * 对应 Python 端 web/utils/echarts_builder.py
 */

type Row = Record<string, unknown>;

const C_UP = '#ef232a';
const C_DOWN = '#14b143';
const C_MA5 = '#ffd700';
const C_MA10 = '#ff8c00';
const C_MA20 = '#00bfff';
const C_MA60 = '#da70d6';
const C_BB = '#8888ff';
const C_VOL_UP = '#ef232a88';
const C_VOL_DN = '#14b14388';
const C_MACD_P = '#ef232a';
const C_MACD_N = '#14b143';
const C_RSI = '#00e5ff';
const C_K = '#ffdd57';
const C_D = '#ff8c00';
const C_J = '#ff4c9f';

function n(v: unknown): number | null {
  if (v == null) return null;
  const f = Number(v);
  return isNaN(f) ? null : Math.round(f * 10000) / 10000;
}

/* ── K线图 ───────────────────────────────────── */
export function buildKlineOption(
  data: Row[],
  title = '',
  opts = { showBB: true, showMACD: true, showRSI: true, showKDJ: false },
) {
  const dates = data.map((r) => String(r.trade_date));
  const ohlc = data.map((r) => [
    n(r.open_qfq), n(r.close_qfq), n(r.low_qfq), n(r.high_qfq),
  ]);
  const vols = data.map((r) => n(r.vol));
  const volColors = data.map((r) =>
    (Number(r.close_qfq) || 0) >= (Number(r.open_qfq) || 0) ? C_VOL_UP : C_VOL_DN,
  );

  const activeSub = [opts.showMACD, opts.showRSI, opts.showKDJ].filter(Boolean).length;
  const mainH = 52 - activeSub * 2;
  const volTop = mainH + 4;
  const volH = 8;
  const subH = activeSub > 0 ? 10 : 0;
  let subStart = volTop + volH + 3;

  const grids: Record<string, string>[] = [
    { left: '5%', right: '3%', top: '5%', height: `${mainH}%` },
    { left: '5%', right: '3%', top: `${volTop}%`, height: `${volH}%` },
  ];
  const subTops: number[] = [];
  for (let i = 0; i < activeSub; i++) {
    subTops.push(subStart);
    grids.push({ left: '5%', right: '3%', top: `${subStart}%`, height: `${subH}%` });
    subStart += subH + 2;
  }

  const nGrids = grids.length;
  const xIndices = Array.from({ length: nGrids }, (_, i) => i);

  const xAxes = xIndices.map((i) => ({
    gridIndex: i, type: 'category', data: dates, boundaryGap: true,
    axisLine: { lineStyle: { color: '#444' } },
    axisLabel: { show: i === nGrids - 1, color: '#aaa', fontSize: 10 },
    axisTick: { show: false }, splitLine: { show: false },
  }));

  const yAxes: Record<string, unknown>[] = [
    { gridIndex: 0, scale: true, splitLine: { lineStyle: { color: '#333' } },
      axisLabel: { color: '#aaa', fontSize: 10 }, axisLine: { show: false }, axisTick: { show: false } },
    { gridIndex: 1, scale: true, axisLabel: { color: '#aaa', fontSize: 9 },
      splitLine: { show: false }, axisLine: { show: false }, axisTick: { show: false } },
  ];
  for (let gi = 2; gi < nGrids; gi++) {
    yAxes.push({
      gridIndex: gi, scale: true, axisLabel: { color: '#aaa', fontSize: 9 },
      splitLine: { lineStyle: { color: '#2a2a2a' } }, axisLine: { show: false }, axisTick: { show: false },
    });
  }

  const series: Record<string, unknown>[] = [];

  // K线
  series.push({
    name: 'K线', type: 'candlestick', xAxisIndex: 0, yAxisIndex: 0, data: ohlc,
    itemStyle: { color: C_UP, color0: C_DOWN, borderColor: C_UP, borderColor0: C_DOWN },
  });

  // 均线
  for (const [col, color, name] of [
    ['ma5', C_MA5, 'MA5'], ['ma10', C_MA10, 'MA10'],
    ['ma20', C_MA20, 'MA20'], ['ma60', C_MA60, 'MA60'],
  ]) {
    if (data[0]?.[col] !== undefined) {
      series.push({
        name, type: 'line', xAxisIndex: 0, yAxisIndex: 0,
        data: data.map((r) => n(r[col])),
        lineStyle: { width: 1, color }, symbol: 'none',
      });
    }
  }

  // 布林带
  if (opts.showBB && data[0]?.bb_upper !== undefined) {
    for (const [col, name, dash] of [
      ['bb_upper', 'BB上轨', false], ['bb_mid', 'BB中轨', true], ['bb_lower', 'BB下轨', false],
    ]) {
      series.push({
        name, type: 'line', xAxisIndex: 0, yAxisIndex: 0,
        data: data.map((r) => n(r[col as string])),
        lineStyle: { width: 1, color: C_BB, type: dash ? 'dashed' : 'solid', opacity: 0.6 },
        symbol: 'none',
      });
    }
  }

  // 成交量
  series.push({
    name: '成交量', type: 'bar', xAxisIndex: 1, yAxisIndex: 1,
    data: vols.map((v, i) => ({ value: v, itemStyle: { color: volColors[i] } })),
    barMaxWidth: 6,
  });

  // 副图
  let subGi = 2;
  if (opts.showMACD && data[0]?.macd_dif !== undefined) {
    const gi = subGi++;
    series.push({
      name: 'MACD柱', type: 'bar', xAxisIndex: gi, yAxisIndex: gi,
      data: data.map((r) => ({
        value: n(r.macd_bar),
        itemStyle: { color: (Number(r.macd_bar) || 0) >= 0 ? C_MACD_P : C_MACD_N },
      })),
      barMaxWidth: 4,
    });
    series.push({
      name: 'DIF', type: 'line', xAxisIndex: gi, yAxisIndex: gi,
      data: data.map((r) => n(r.macd_dif)),
      lineStyle: { width: 1, color: '#ffdd57' }, symbol: 'none',
    });
    series.push({
      name: 'DEA', type: 'line', xAxisIndex: gi, yAxisIndex: gi,
      data: data.map((r) => n(r.macd_dea)),
      lineStyle: { width: 1, color: '#ff8c00' }, symbol: 'none',
    });
  }

  if (opts.showRSI && data[0]?.rsi_14 !== undefined) {
    const gi = subGi++;
    series.push({
      name: 'RSI14', type: 'line', xAxisIndex: gi, yAxisIndex: gi,
      data: data.map((r) => n(r.rsi_14)),
      lineStyle: { width: 1.5, color: C_RSI }, symbol: 'none',
      markLine: {
        silent: true, symbol: 'none',
        data: [
          { yAxis: 70, lineStyle: { color: '#ff555566', type: 'dashed' } },
          { yAxis: 30, lineStyle: { color: '#55ff5566', type: 'dashed' } },
        ],
      },
    });
  }

  if (opts.showKDJ && data[0]?.kdj_k !== undefined) {
    const gi = subGi;
    for (const [col, color, name] of [['kdj_k', C_K, 'K'], ['kdj_d', C_D, 'D'], ['kdj_j', C_J, 'J']]) {
      series.push({
        name, type: 'line', xAxisIndex: gi, yAxisIndex: gi,
        data: data.map((r) => n(r[col])),
        lineStyle: { width: 1.2, color }, symbol: 'none',
      });
    }
  }

  const legendData = ['K线', 'MA5', 'MA10', 'MA20', 'MA60'];
  if (opts.showBB) legendData.push('BB上轨', 'BB中轨', 'BB下轨');
  if (opts.showMACD) legendData.push('DIF', 'DEA');
  if (opts.showRSI) legendData.push('RSI14');
  if (opts.showKDJ) legendData.push('K', 'D', 'J');

  return {
    backgroundColor: 'transparent',
    animation: false,
    title: { text: title, textStyle: { color: '#ddd', fontSize: 14 }, left: '5%', top: '0%' },
    legend: {
      data: legendData, top: '1%', right: '5%',
      textStyle: { color: '#aaa', fontSize: 10 }, itemWidth: 12, itemHeight: 8,
    },
    tooltip: {
      trigger: 'axis', axisPointer: { type: 'cross', lineStyle: { color: '#555' } },
      backgroundColor: 'rgba(20,20,30,0.92)', borderColor: '#555',
      textStyle: { color: '#ddd', fontSize: 12 },
    },
    axisPointer: { link: [{ xAxisIndex: 'all' }] },
    grid: grids, xAxis: xAxes, yAxis: yAxes,
    dataZoom: [
      { type: 'inside', xAxisIndex: xIndices, start: Math.max(0, 100 - Math.round(120 / Math.max(dates.length, 1) * 100)), end: 100 },
      { type: 'slider', xAxisIndex: xIndices, bottom: '1%', height: 18, borderColor: '#555',
        fillerColor: 'rgba(100,100,200,0.15)', textStyle: { color: '#888' } },
    ],
    series,
  };
}

/* ── 板块强度条形图 ───────────────────────────── */
export function buildSectorBar(data: Row[]) {
  const sorted = [...data]
    .sort((a, b) => (Number(a.c1_rank) || 0) - (Number(b.c1_rank) || 0))
    .slice(-30);
  const names = sorted.map((r) => String(r.sector_name || r.sector_code));
  return {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    legend: { data: ['资金流(C1)', '扩散度(C3)', '动量(C4)'], textStyle: { color: '#aaa' }, top: '2%' },
    grid: { left: '18%', right: '5%', top: '8%', bottom: '5%' },
    xAxis: { type: 'value', min: 0, max: 5, axisLabel: { color: '#aaa' }, splitLine: { lineStyle: { color: '#333' } } },
    yAxis: { type: 'category', data: names, axisLabel: { color: '#ccc', fontSize: 11 } },
    series: [
      { name: '资金流(C1)', type: 'bar', data: sorted.map((r) => n(r.c1_rank)), barMaxWidth: 10, itemStyle: { color: '#ef7c8e' } },
      { name: '扩散度(C3)', type: 'bar', data: sorted.map((r) => n(r.c3_rank)), barMaxWidth: 10, itemStyle: { color: '#4fc3f7' } },
      { name: '动量(C4)', type: 'bar', data: sorted.map((r) => n(r.c4_rank)), barMaxWidth: 10, itemStyle: { color: '#aed581' } },
    ],
  };
}

/* ── 板块趋势迷你折线 ─────────────────────────── */
export function buildSectorTrendLine(data: Row[], sectorName = '') {
  const sorted = [...data].sort((a, b) => String(a.trade_date).localeCompare(String(b.trade_date)));
  return {
    backgroundColor: 'transparent',
    grid: { left: '8%', right: '5%', top: '10%', bottom: '15%' },
    tooltip: { trigger: 'axis' },
    xAxis: { type: 'category', data: sorted.map((r) => String(r.trade_date)), axisLabel: { color: '#888', fontSize: 9 } },
    yAxis: { type: 'value', scale: true, axisLabel: { color: '#888', fontSize: 9 }, splitLine: { lineStyle: { color: '#2a2a2a' } } },
    series: [{
      name: sectorName, type: 'line',
      data: sorted.map((r) => n(r.c1_sfr)),
      areaStyle: { opacity: 0.2, color: '#4fc3f7' },
      lineStyle: { color: '#4fc3f7', width: 1.5 },
      symbol: 'none',
    }],
  };
}

/* ── 因子趋势多线图 ──────────────────────────── */
export function buildFactorTrend(
  data: Row[],
  seriesConfig: { col: string; name: string; color: string }[],
  title = '',
) {
  const sorted = [...data].sort((a, b) => String(a.trade_date).localeCompare(String(b.trade_date)));
  const dates = sorted.map((r) => String(r.trade_date));
  return {
    backgroundColor: 'transparent',
    title: { text: title, textStyle: { color: '#ccc', fontSize: 13 }, left: '3%', top: '2%' },
    tooltip: { trigger: 'axis' },
    legend: {
      data: seriesConfig.map((c) => c.name),
      textStyle: { color: '#aaa', fontSize: 10 }, top: '2%', right: '5%',
    },
    grid: { left: '8%', right: '5%', top: '18%', bottom: '18%' },
    xAxis: { type: 'category', data: dates, axisLabel: { color: '#888', fontSize: 9, rotate: 30 } },
    yAxis: { type: 'value', scale: true, axisLabel: { color: '#888' }, splitLine: { lineStyle: { color: '#2a2a2a' } } },
    dataZoom: [{ type: 'inside', start: 0, end: 100 }],
    series: seriesConfig.map((cfg) => ({
      name: cfg.name, type: 'line',
      data: sorted.map((r) => n(r[cfg.col])),
      lineStyle: { color: cfg.color, width: 1.5 },
      itemStyle: { color: cfg.color },
      symbol: 'none',
    })),
  };
}

/* ── 评分分解堆叠条形图 ──────────────────────── */
const SCORE_WEIGHTS: [string, string, number, string][] = [
  ['a1_score', 'A1 主力流入', 0.05, '#ef7c8e'],
  ['a2_score', 'A2 散户流出', 0.05, '#f48fb1'],
  ['a3_score', 'A3 主力持续', 0.15, '#e57373'],
  ['a4_score', 'A4 量价背离', 0.05, '#ef9a9a'],
  ['b1_score', 'B1 动量', 0.15, '#4fc3f7'],
  ['b2_score', 'B2 均线多头', 0.20, '#29b6f6'],
  ['b3_score', 'B3 相对强度', 0.10, '#81d4fa'],
  ['b4_score', 'B4 涨停', 0.05, '#b3e5fc'],
  ['c1_score', 'C1 板块资金', 0.10, '#aed581'],
  ['c3_score', 'C3 板块扩散', 0.05, '#c5e1a5'],
  ['c4_score', 'C4 板块动量', 0.05, '#dce775'],
];

export function buildScoreDecomposition(row: Row) {
  const legendData: string[] = [];
  const series = SCORE_WEIGHTS.map(([col, name, weight, color]) => {
    const scoreVal = Number(row[col]) || 0;
    const weighted = Math.round(scoreVal * weight * 1000) / 1000;
    legendData.push(name);
    return {
      name, type: 'bar', stack: 'total',
      data: [weighted], itemStyle: { color }, barMaxWidth: 30,
      label: {
        show: weighted >= 0.15, position: 'inside',
        formatter: name.slice(0, 2), fontSize: 9, color: '#fff',
      },
    };
  });

  return {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    legend: { data: legendData, textStyle: { color: '#aaa', fontSize: 9 }, top: '2%', type: 'scroll' },
    grid: { left: '5%', right: '3%', top: '22%', bottom: '10%' },
    xAxis: { type: 'value', min: 0, max: 5, axisLabel: { color: '#aaa' }, splitLine: { lineStyle: { color: '#333' } } },
    yAxis: { type: 'category', data: ['评分分解'], axisLabel: { color: '#ccc' } },
    series,
  };
}
