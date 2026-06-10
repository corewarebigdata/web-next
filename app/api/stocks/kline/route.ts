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
    SELECT trade_date, open, high, low, close,
           open_qfq, high_qfq, low_qfq, close_qfq, pre_close_qfq,
           vol, amount, pct_chg
    FROM indicators.dwd_stock_quote_daily
    WHERE ts_code = '${ts_code}'
      AND trade_date >= '${start}' AND trade_date <= '${end}'
    ORDER BY trade_date
  `);
  return NextResponse.json(rows);
}
