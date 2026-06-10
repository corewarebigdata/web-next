import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/clickhouse';

const TABLES = [
  { layer: 'ODS', name: 'daily', table: 'indicators.ods_tushare_daily', dateColumn: 'trade_date' },
  { layer: 'ODS', name: 'adjFactor', table: 'indicators.ods_tushare_adj_factor', dateColumn: 'trade_date' },
  { layer: 'ODS', name: 'dailyBasic', table: 'indicators.ods_tushare_daily_basic', dateColumn: 'trade_date' },
  { layer: 'ODS', name: 'stkLimit', table: 'indicators.ods_tushare_stk_limit', dateColumn: 'trade_date' },
  { layer: 'ODS', name: 'moneyflow', table: 'indicators.ods_tushare_moneyflow', dateColumn: 'trade_date' },
  { layer: 'ODS', name: 'indexDaily', table: 'indicators.ods_tushare_index_daily', dateColumn: 'trade_date' },
  { layer: 'ODS', name: 'fundNav', table: 'indicators.ods_tushare_fund_nav', dateColumn: 'nav_date' },
  { layer: 'DWD', name: 'stock_quote', table: 'indicators.dwd_stock_quote_daily', dateColumn: 'trade_date' },
  { layer: 'DWD', name: 'moneyflow', table: 'indicators.dwd_moneyflow_daily', dateColumn: 'trade_date' },
  { layer: 'DWD', name: 'northbound_flow', table: 'indicators.dwd_northbound_flow_daily', dateColumn: 'trade_date' },
  { layer: 'ADS', name: 'factor_raw', table: 'indicators.ads_factor_raw_daily', dateColumn: 'trade_date' },
  { layer: 'ADS', name: 'factor_stock', table: 'indicators.ads_factor_stock_daily', dateColumn: 'trade_date' },
  { layer: 'ADS', name: 'factor_sector', table: 'indicators.ads_factor_sector_daily', dateColumn: 'trade_date' },
  { layer: 'ADS', name: 'market_env', table: 'indicators.ads_market_env', dateColumn: 'trade_date' },
  { layer: 'ADS', name: 'market_env_feature', table: 'indicators.ads_market_env_feature_daily', dateColumn: 'trade_date' },
  { layer: 'ADS', name: 'candidate_pool', table: 'indicators.ads_candidate_pool_daily', dateColumn: 'trade_date' },
  { layer: 'ADS', name: 'signal', table: 'indicators.ads_signal_daily', dateColumn: 'trade_date' },
  { layer: 'ADS', name: 'dashboard', table: 'indicators.ads_stock_dashboard_daily', dateColumn: 'trade_date' },
  { layer: 'ADS', name: 'portfolio_target', table: 'indicators.ads_portfolio_target_daily', dateColumn: 'trade_date' },
] as const;

function normalizeDate(value: string | null): string {
  const raw = (value || '20260603').replace(/-/g, '');
  if (!/^\d{8}$/.test(raw)) throw new Error('date must be YYYYMMDD');
  return `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`;
}

export async function GET(req: NextRequest) {
  try {
    const target = normalizeDate(req.nextUrl.searchParams.get('date'));
    const compactDate = target.replace(/-/g, '');

    const counts = await Promise.all(TABLES.map(async (spec) => {
      try {
        const rows = await query<{ cnt: string }>(`
          SELECT count() AS cnt
          FROM ${spec.table}
          WHERE ${spec.dateColumn} = toDate('${target}')
        `);
        return { ...spec, count: Number(rows[0]?.cnt ?? 0), exists: true };
      } catch (error) {
        return { ...spec, count: 0, exists: false, error: error instanceof Error ? error.message : String(error) };
      }
    }));

    const logs = await query<{
      trade_date: string | null;
      layer: string;
      task_name: string;
      status: string;
      start_time: string;
      end_time: string | null;
      duration_sec: number | null;
      error_message: string | null;
    }>(`
      SELECT trade_date, layer, task_name, status, start_time, end_time, duration_sec, error_message
      FROM indicators.etl_schedule_log
      WHERE trade_date = toDate('${target}')
         OR task_name = concat('manual_rerun_', '${compactDate}')
      ORDER BY start_time DESC
      LIMIT 80
    `);

    const latestManualRun = await query<{
      run_id: string;
      status: string;
      start_time: string;
      end_time: string | null;
      duration_sec: number | null;
      error_message: string | null;
    }>(`
      SELECT run_id, status, start_time, end_time, duration_sec, error_message
      FROM indicators.etl_schedule_log
      WHERE task_name = concat('manual_rerun_', '${compactDate}')
      ORDER BY start_time DESC
      LIMIT 1
    `);

    return NextResponse.json({ success: true, date: target, counts, logs, latestManualRun: latestManualRun[0] ?? null });
  } catch (error) {
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : String(error) }, { status: 400 });
  }
}
