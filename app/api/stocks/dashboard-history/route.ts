import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/clickhouse';

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const ts_code = p.get('ts_code');
  const start = p.get('start');
  const end = p.get('end');
  if (!ts_code || !start || !end) {
    return NextResponse.json({ error: 'ts_code, start, end required' }, { status: 400 });
  }
  const rows = await query(`
    SELECT trade_date, mf_net_1d, mf_net_5d, mfi_pct, rfi_pct,
           mfi_cont_5d, composite_score, signal_type,
           ma5, ma10, ma20, ma60, ma_bull_score, ma_trend
    FROM indicators.ads_stock_dashboard_daily
    WHERE ts_code = '${ts_code}'
      AND trade_date >= '${start}' AND trade_date <= '${end}'
    ORDER BY trade_date
  `);
  return NextResponse.json(rows);
}
