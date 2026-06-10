import { NextResponse } from 'next/server';
import { query } from '@/lib/clickhouse';

export async function GET() {
  const rows = await query(`
    SELECT DISTINCT ts_code, stock_name, sector_code
    FROM indicators.ads_stock_dashboard_daily
    WHERE trade_date = (SELECT max(trade_date) FROM indicators.ads_stock_dashboard_daily)
    ORDER BY ts_code
  `);
  return NextResponse.json(rows);
}
