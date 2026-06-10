import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/clickhouse';

export async function GET(req: NextRequest) {
  const days = Number(req.nextUrl.searchParams.get('days') || 15);
  const rows = await query(`
    SELECT s.trade_date, s.ts_code,
           ifNull(d.stock_name, s.ts_code) AS stock_name,
           s.signal_type, s.signal_reason,
           round(s.composite_score, 2) AS score,
           s.market_regime,
           round(d.pct_chg, 2) AS pct_chg_today
    FROM indicators.ads_signal_daily s
    LEFT JOIN indicators.ads_stock_dashboard_daily d
        ON s.ts_code = d.ts_code AND s.trade_date = d.trade_date
    WHERE s.signal_type IN ('BUY', 'SELL')
      AND s.trade_date >= (
          SELECT addDays(max(trade_date), -${days})
          FROM indicators.ads_signal_daily
      )
    ORDER BY s.trade_date DESC, s.signal_type
  `);
  return NextResponse.json(rows);
}
