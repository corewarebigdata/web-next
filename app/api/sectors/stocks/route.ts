import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/clickhouse';

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const sector_code = p.get('sector_code');
  const date = p.get('date');
  if (!sector_code) return NextResponse.json({ error: 'sector_code required' }, { status: 400 });

  const whereDate = date
    ? `trade_date = '${date}'`
    : `trade_date = (SELECT max(trade_date) FROM indicators.ads_stock_dashboard_daily)`;

  const rows = await query(`
    SELECT ts_code, stock_name, close_qfq,
           round(pct_chg, 2) AS pct_chg,
           ma_bull_score, ma_trend,
           round(mfi_pct * 100, 2) AS mfi_pct,
           mfi_cont_5d,
           sector_c1_rank,
           round(ifNull(composite_score, 0), 2) AS composite_score,
           ifNull(signal_type, '') AS signal_type
    FROM indicators.ads_stock_dashboard_daily
    WHERE sector_code = '${sector_code}' AND ${whereDate}
    ORDER BY composite_score DESC
  `);
  return NextResponse.json(rows);
}
