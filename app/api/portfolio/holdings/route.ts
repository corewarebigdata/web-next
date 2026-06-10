import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/clickhouse';

export async function GET(req: NextRequest) {
  const date = req.nextUrl.searchParams.get('date');
  const whereDate = date
    ? `p.trade_date = '${date}'`
    : `p.trade_date = (SELECT max(trade_date) FROM indicators.ads_portfolio_target_daily)`;

  const rows = await query(`
    SELECT p.ts_code,
           ifNull(d.stock_name, p.ts_code) AS stock_name,
           p.market_regime,
           round(p.target_weight * 100, 1) AS weight_pct,
           round(p.composite_score, 2) AS score,
           p.sector_code, p.entry_date,
           dateDiff('day', p.entry_date, p.trade_date) AS hold_days,
           round(d.pct_chg, 2) AS pct_chg_today,
           round(d.mfi_pct * 100, 2) AS mfi_pct
    FROM indicators.ads_portfolio_target_daily p
    LEFT JOIN indicators.ads_stock_dashboard_daily d
        ON p.ts_code = d.ts_code AND p.trade_date = d.trade_date
    WHERE ${whereDate}
    ORDER BY p.composite_score DESC
  `);
  return NextResponse.json(rows);
}
