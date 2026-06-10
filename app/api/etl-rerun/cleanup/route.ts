import { NextRequest, NextResponse } from 'next/server';
import { ch, query } from '@/lib/clickhouse';

const TABLES = [
  { layer: 'ODS', table: 'indicators.ods_tushare_daily', dateColumn: 'trade_date' },
  { layer: 'ODS', table: 'indicators.ods_tushare_adj_factor', dateColumn: 'trade_date' },
  { layer: 'ODS', table: 'indicators.ods_tushare_daily_basic', dateColumn: 'trade_date' },
  { layer: 'ODS', table: 'indicators.ods_tushare_stk_limit', dateColumn: 'trade_date' },
  { layer: 'ODS', table: 'indicators.ods_tushare_moneyflow', dateColumn: 'trade_date' },
  { layer: 'ODS', table: 'indicators.ods_tushare_index_daily', dateColumn: 'trade_date' },
  { layer: 'ODS', table: 'indicators.ods_tushare_fund_nav', dateColumn: 'nav_date' },
  { layer: 'DWD', table: 'indicators.dwd_stock_quote_daily', dateColumn: 'trade_date' },
  { layer: 'DWD', table: 'indicators.dwd_moneyflow_daily', dateColumn: 'trade_date' },
  { layer: 'DWD', table: 'indicators.dwd_northbound_flow_daily', dateColumn: 'trade_date' },
  { layer: 'ADS', table: 'indicators.ads_factor_raw_daily', dateColumn: 'trade_date' },
  { layer: 'ADS', table: 'indicators.ads_factor_stock_daily', dateColumn: 'trade_date' },
  { layer: 'ADS', table: 'indicators.ads_factor_sector_daily', dateColumn: 'trade_date' },
  { layer: 'ADS', table: 'indicators.ads_market_env', dateColumn: 'trade_date' },
  { layer: 'ADS', table: 'indicators.ads_market_env_feature_daily', dateColumn: 'trade_date' },
  { layer: 'ADS', table: 'indicators.ads_candidate_pool_daily', dateColumn: 'trade_date' },
  { layer: 'ADS', table: 'indicators.ads_signal_daily', dateColumn: 'trade_date' },
  { layer: 'ADS', table: 'indicators.ads_stock_dashboard_daily', dateColumn: 'trade_date' },
  { layer: 'ADS', table: 'indicators.ads_portfolio_target_daily', dateColumn: 'trade_date' },
] as const;

function normalizeDate(value: unknown): string {
  const raw = String(value || '20260603').replace(/-/g, '');
  if (!/^\d{8}$/.test(raw)) throw new Error('date must be YYYYMMDD');
  return `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const target = normalizeDate(body.date);
    const results = [];

    for (const spec of TABLES) {
      try {
        const before = await query<{ cnt: string }>(`
          SELECT count() AS cnt
          FROM ${spec.table}
          WHERE ${spec.dateColumn} = toDate('${target}')
        `);
        const count = Number(before[0]?.cnt ?? 0);
        if (count > 0) {
          await ch.command({
            query: `ALTER TABLE ${spec.table} DELETE WHERE ${spec.dateColumn} = toDate('${target}') SETTINGS mutations_sync = 1`,
          });
        }
        results.push({ ...spec, deleted: count, success: true });
      } catch (error) {
        results.push({ ...spec, deleted: 0, success: false, error: error instanceof Error ? error.message : String(error) });
      }
    }

    const deleted = results.reduce((sum, row) => sum + row.deleted, 0);
    return NextResponse.json({ success: true, date: target, deleted, results });
  } catch (error) {
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : String(error) }, { status: 400 });
  }
}
