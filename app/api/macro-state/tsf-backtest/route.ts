import { NextResponse } from 'next/server';
import { ch, query } from '@/lib/clickhouse';

const TSF_STOCK_URL = 'https://sc.macromicro.me/series/5926/cn-total-social-financing-stock-yoy';
const INDEX_CODES = ['000001.SH', '000300.SH'] as const;
const HORIZONS = [1, 3, 6, 12] as const;
const FALLBACK_TSF_STOCK_YOY: TsfPoint[] = [
  { month: '2015-03', value: 13.1 },
  { month: '2016-03', value: 13.37 },
  { month: '2016-09', value: 12.48 },
  { month: '2017-03', value: 15.7 },
  { month: '2017-09', value: 14.9 },
  { month: '2018-03', value: 12.7 },
  { month: '2018-09', value: 11.2 },
  { month: '2019-03', value: 11.2 },
  { month: '2019-09', value: 10.7 },
  { month: '2020-03', value: 11.5 },
  { month: '2020-09', value: 13.5 },
  { month: '2021-03', value: 12.3 },
  { month: '2021-09', value: 10.0 },
  { month: '2022-03', value: 10.5 },
  { month: '2022-09', value: 10.6 },
  { month: '2023-03', value: 10.0 },
  { month: '2023-09', value: 9.0 },
  { month: '2024-03', value: 8.7 },
  { month: '2024-09', value: 8.0 },
  { month: '2025-03', value: 8.4 },
  { month: '2025-09', value: 8.7 },
  { month: '2026-03', value: 7.9 },
  { month: '2026-04', value: 7.8 },
];

type TsfPoint = {
  month: string;
  value: number;
};

type IndexMonthlyRow = {
  index_code: string;
  month: string;
  close_value: number;
};

type JoinedRow = {
  index_code: string;
  month: string;
  signal_month: string;
  close: number;
  tsf_stock_yoy: number;
  fwd_1m: number | null;
  fwd_3m: number | null;
  fwd_6m: number | null;
  fwd_12m: number | null;
};

type StatRow = {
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
};

function sqlString(value: string) {
  return `'${value.replace(/'/g, "''")}'`;
}

function sqlNumber(value: number | null) {
  return value === null || !Number.isFinite(value) ? 'NULL' : String(value);
}

function addMonths(month: string, delta: number) {
  const [year, monthNo] = month.split('-').map(Number);
  const date = new Date(Date.UTC(year, monthNo - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

function pearson(xs: number[], ys: number[]) {
  if (xs.length < 3 || xs.length !== ys.length) return null;
  const xMean = xs.reduce((sum, value) => sum + value, 0) / xs.length;
  const yMean = ys.reduce((sum, value) => sum + value, 0) / ys.length;
  let numerator = 0;
  let xDen = 0;
  let yDen = 0;
  for (let index = 0; index < xs.length; index += 1) {
    const x = xs[index] - xMean;
    const y = ys[index] - yMean;
    numerator += x * y;
    xDen += x * x;
    yDen += y * y;
  }
  const denominator = Math.sqrt(xDen * yDen);
  return denominator === 0 ? null : numerator / denominator;
}

function ranks(values: number[]) {
  const sorted = values.map((value, index) => ({ value, index })).sort((a, b) => a.value - b.value);
  const result = new Array<number>(values.length);
  for (let index = 0; index < sorted.length; index += 1) {
    result[sorted[index].index] = index + 1;
  }
  return result;
}

function average(values: number[]) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}

function parseTsfStockYoy(html: string): TsfPoint[] {
  const matches = Array.from(html.matchAll(/atob\("([A-Za-z0-9+/=]+)"\)/g));
  for (const match of matches) {
    try {
      const payload = JSON.parse(Buffer.from(match[1], 'base64').toString('utf8')) as unknown;
      if (!Array.isArray(payload) || !Array.isArray(payload[0]) || payload[0].length !== 2) continue;
      return payload
        .map((item) => {
          const [timestamp, value] = item as [number, number];
          const date = new Date(timestamp);
          return {
            month: `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`,
            value: Number(value),
          };
        })
        .filter((item) => item.month && Number.isFinite(item.value))
        .sort((a, b) => a.month.localeCompare(b.month));
    } catch {
      continue;
    }
  }
  throw new Error('TSF stock YoY data not found');
}

async function fetchTsfStockYoy() {
  try {
    const response = await fetch(TSF_STOCK_URL, {
      cache: 'no-store',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        Referer: 'https://sc.macromicro.me/',
      },
    });
    if (!response.ok) throw new Error(`TSF source HTTP ${response.status}`);
    return { points: parseTsfStockYoy(await response.text()), mode: 'online' };
  } catch {
    return { points: FALLBACK_TSF_STOCK_YOY, mode: 'fallback' };
  }
}

async function ensureTables() {
  await ch.command({
    query: `
      CREATE TABLE IF NOT EXISTS indicators.ods_macro_tsf_stock_yoy_monthly (
        stat_month String,
        tsf_stock_yoy Nullable(Float64),
        source String,
        created_at DateTime DEFAULT now()
      ) ENGINE = ReplacingMergeTree()
      ORDER BY stat_month
    `,
  });
  await ch.command({
    query: `
      CREATE TABLE IF NOT EXISTS indicators.ads_macro_tsf_index_backtest_monthly (
        index_code String,
        month String,
        signal_month String,
        close Float64,
        tsf_stock_yoy Float64,
        fwd_1m Nullable(Float64),
        fwd_3m Nullable(Float64),
        fwd_6m Nullable(Float64),
        fwd_12m Nullable(Float64),
        created_at DateTime DEFAULT now()
      ) ENGINE = ReplacingMergeTree()
      ORDER BY (index_code, month)
    `,
  });
  await ch.command({
    query: `
      CREATE TABLE IF NOT EXISTS indicators.ads_macro_tsf_index_backtest_stats (
        index_code String,
        factor String,
        horizon String,
        sample_size UInt32,
        corr Nullable(Float64),
        spearman Nullable(Float64),
        q1_avg Nullable(Float64),
        q5_avg Nullable(Float64),
        q5_minus_q1 Nullable(Float64),
        q1_hit Nullable(Float64),
        q5_hit Nullable(Float64),
        created_at DateTime DEFAULT now()
      ) ENGINE = ReplacingMergeTree()
      ORDER BY (index_code, factor, horizon)
    `,
  });
}

async function writeTsf(points: TsfPoint[]) {
  if (!points.length) return;
  const values = points
    .map((point) => `(${sqlString(point.month)}, ${sqlNumber(point.value)}, 'MacroMicro/PBOC')`)
    .join(',');
  await ch.command({
    query: `
      INSERT INTO indicators.ods_macro_tsf_stock_yoy_monthly
      (stat_month, tsf_stock_yoy, source)
      VALUES ${values}
    `,
  });
}

async function loadTsfFromClickHouse() {
  return query<TsfPoint>(`
    SELECT stat_month AS month, argMax(tsf_stock_yoy, created_at) AS value
    FROM indicators.ods_macro_tsf_stock_yoy_monthly
    WHERE tsf_stock_yoy IS NOT NULL
    GROUP BY stat_month
    ORDER BY stat_month ASC
  `);
}

async function loadIndexMonthly() {
  return query<IndexMonthlyRow>(`
    SELECT
      ts_code AS index_code,
      formatDateTime(toStartOfMonth(trade_date), '%Y-%m') AS month,
      argMax(close, trade_date) AS close_value
    FROM indicators.ods_tushare_index_daily
    WHERE ts_code IN (${INDEX_CODES.map(sqlString).join(',')}) AND close IS NOT NULL
    GROUP BY ts_code, month
    ORDER BY ts_code, month
  `);
}

function buildJoinedRows(tsf: TsfPoint[], indexRows: IndexMonthlyRow[]) {
  const tsfByMonth = new Map(tsf.map((point) => [point.month, point.value]));
  const rows: JoinedRow[] = [];
  for (const code of INDEX_CODES) {
    const monthly = indexRows.filter((row) => row.index_code === code).sort((a, b) => a.month.localeCompare(b.month));
    for (let index = 0; index < monthly.length; index += 1) {
      const signalMonth = addMonths(monthly[index].month, -1);
      const signal = tsfByMonth.get(signalMonth);
      if (signal === undefined) continue;
      const forward = (horizon: number) => {
        const future = monthly[index + horizon]?.close_value;
        return future === undefined ? null : future / monthly[index].close_value - 1;
      };
      rows.push({
        index_code: code,
        month: monthly[index].month,
        signal_month: signalMonth,
        close: monthly[index].close_value,
        tsf_stock_yoy: signal,
        fwd_1m: forward(1),
        fwd_3m: forward(3),
        fwd_6m: forward(6),
        fwd_12m: forward(12),
      });
    }
  }
  return rows.filter((row) => row.fwd_1m !== null && row.fwd_3m !== null && row.fwd_6m !== null && row.fwd_12m !== null);
}

function buildStats(rows: JoinedRow[]) {
  const stats: StatRow[] = [];
  for (const code of INDEX_CODES) {
    const byCode = rows.filter((row) => row.index_code === code);
    for (const horizon of HORIZONS) {
      const returnKey = `fwd_${horizon}m` as const;
      const valid = byCode.filter((row) => row[returnKey] !== null) as Array<JoinedRow & Record<typeof returnKey, number>>;
      const xs = valid.map((row) => row.tsf_stock_yoy);
      const ys = valid.map((row) => row[returnKey]);
      const sorted = [...valid].sort((a, b) => a.tsf_stock_yoy - b.tsf_stock_yoy);
      const bucketSize = Math.max(1, Math.floor(sorted.length / 5));
      const q1 = sorted.slice(0, bucketSize).map((row) => row[returnKey]);
      const q5 = sorted.slice(-bucketSize).map((row) => row[returnKey]);
      const q1Avg = average(q1);
      const q5Avg = average(q5);
      stats.push({
        index_code: code,
        factor: 'tsf_stock_yoy',
        horizon: `${horizon}m`,
        sample_size: valid.length,
        corr: pearson(xs, ys),
        spearman: pearson(ranks(xs), ranks(ys)),
        q1_avg: q1Avg,
        q5_avg: q5Avg,
        q5_minus_q1: q1Avg === null || q5Avg === null ? null : q5Avg - q1Avg,
        q1_hit: average(q1.map((value) => (value > 0 ? 1 : 0))),
        q5_hit: average(q5.map((value) => (value > 0 ? 1 : 0))),
      });
    }
  }
  return stats;
}

async function writeJoined(rows: JoinedRow[]) {
  if (!rows.length) return;
  const values = rows
    .map(
      (row) => `(${[
        sqlString(row.index_code),
        sqlString(row.month),
        sqlString(row.signal_month),
        sqlNumber(row.close),
        sqlNumber(row.tsf_stock_yoy),
        sqlNumber(row.fwd_1m),
        sqlNumber(row.fwd_3m),
        sqlNumber(row.fwd_6m),
        sqlNumber(row.fwd_12m),
      ].join(',')})`,
    )
    .join(',');
  await ch.command({
    query: `
      INSERT INTO indicators.ads_macro_tsf_index_backtest_monthly
      (index_code, month, signal_month, close, tsf_stock_yoy, fwd_1m, fwd_3m, fwd_6m, fwd_12m)
      VALUES ${values}
    `,
  });
}

async function writeStats(stats: StatRow[]) {
  if (!stats.length) return;
  const values = stats
    .map(
      (row) => `(${[
        sqlString(row.index_code),
        sqlString(row.factor),
        sqlString(row.horizon),
        row.sample_size,
        sqlNumber(row.corr),
        sqlNumber(row.spearman),
        sqlNumber(row.q1_avg),
        sqlNumber(row.q5_avg),
        sqlNumber(row.q5_minus_q1),
        sqlNumber(row.q1_hit),
        sqlNumber(row.q5_hit),
      ].join(',')})`,
    )
    .join(',');
  await ch.command({
    query: `
      INSERT INTO indicators.ads_macro_tsf_index_backtest_stats
      (index_code, factor, horizon, sample_size, corr, spearman, q1_avg, q5_avg, q5_minus_q1, q1_hit, q5_hit)
      VALUES ${values}
    `,
  });
}

function toIndexSeries(indexRows: IndexMonthlyRow[]) {
  return INDEX_CODES.map((code) => {
    const rows = indexRows.filter((row) => row.index_code === code).sort((a, b) => a.month.localeCompare(b.month));
    const base = rows[0]?.close_value ?? 1;
    return {
      index_code: code,
      points: rows.map((row) => ({ month: row.month, value: Number(((row.close_value / base) * 100).toFixed(4)) })),
    };
  });
}

export async function GET() {
  try {
    await ensureTables();
    const fetched = await fetchTsfStockYoy();
    await writeTsf(fetched.points);
    const [tsf, indexRows] = await Promise.all([loadTsfFromClickHouse(), loadIndexMonthly()]);
    const joined = buildJoinedRows(tsf, indexRows);
    const stats = buildStats(joined);
    await Promise.all([writeJoined(joined), writeStats(stats)]);

    return NextResponse.json({
      generated_at: new Date().toISOString(),
      source_url: TSF_STOCK_URL,
      source_name: 'MacroMicro 中国-社会融资规模存量(同比)，页面标注来源：中国人民银行',
      source_mode: fetched.mode,
      data_range: {
        tsf_start: tsf[0]?.month ?? '',
        tsf_end: tsf[tsf.length - 1]?.month ?? '',
        sample_size: joined.length,
      },
      tsf,
      index_series: toIndexSeries(indexRows),
      stats,
      tables: [
        'ods_macro_tsf_stock_yoy_monthly',
        'ads_macro_tsf_index_backtest_monthly',
        'ads_macro_tsf_index_backtest_stats',
      ],
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : String(error) }, { status: 500 });
  }
}
