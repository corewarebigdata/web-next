import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/clickhouse';

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const ts_code = p.get('ts_code');
  const date = p.get('date');
  if (!ts_code) return NextResponse.json({ error: 'ts_code required' }, { status: 400 });

  const whereDate = date
    ? `trade_date = '${date}'`
    : `trade_date = (SELECT max(trade_date) FROM indicators.ads_stock_dashboard_daily)`;

  const rows = await query(`
    SELECT * FROM indicators.ads_stock_dashboard_daily
    WHERE ts_code = '${ts_code}' AND ${whereDate}
    LIMIT 1
  `);
  return NextResponse.json(rows[0] ?? null);
}
