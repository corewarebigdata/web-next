import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/clickhouse';

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const min_score = Number(p.get('min_score') || 3.5);
  const min_bull = Number(p.get('min_bull') || 0);
  const min_mfi_cont = Number(p.get('min_mfi_cont') || 0);
  const min_sector_c1 = Number(p.get('min_sector_c1') || 0);
  const limit = Number(p.get('limit') || 50);
  const date = p.get('date');
  const detail = p.get('detail') === '1';

  if (detail) {
    const whereDate = date
      ? `c.trade_date = '${date}'`
      : `c.trade_date = (SELECT max(trade_date) FROM indicators.ads_candidate_pool_daily)`;
    const rows = await query(`
      SELECT c.trade_date, c.ts_code,
             ifNull(d.stock_name, c.ts_code) AS stock_name,
             c.market_regime,
             round(c.composite_score, 2) AS composite_score,
             c.a1_score, c.a2_score, c.a3_score, c.a4_score,
             c.b1_score, c.b2_score, c.b3_score, c.b4_score,
             c.c1_score, c.c3_score, c.c4_score,
             round(ifNull(c.a1_mfi_pct, 0) * 100, 2) AS a1_mfi_pct,
             round(ifNull(c.b1_momentum_20d, 0), 2) AS b1_momentum_20d,
             ifNull(c.sector_code, '') AS sector_code,
             round(c.close_qfq, 2) AS close_qfq
      FROM indicators.ads_candidate_pool_daily c
      LEFT JOIN indicators.ads_stock_dashboard_daily d
          ON c.ts_code = d.ts_code AND c.trade_date = d.trade_date
      WHERE ${whereDate} AND c.composite_score >= ${min_score}
      ORDER BY c.composite_score DESC LIMIT ${limit}
    `);
    return NextResponse.json(rows);
  }

  const whereDate = date
    ? `trade_date = '${date}'`
    : `trade_date = (SELECT max(trade_date) FROM indicators.ads_stock_dashboard_daily)`;
  const rows = await query(`
    SELECT ts_code, stock_name, close_qfq,
           round(pct_chg, 2) AS pct_chg,
           ma_bull_score, ma_trend,
           round(mfi_pct * 100, 2) AS mfi_pct,
           ifNull(mfi_cont_5d, 0) AS mfi_cont_5d,
           sector_code,
           ifNull(sector_c1_rank, 0) AS sector_c1_rank,
           round(ifNull(composite_score, 0), 2) AS composite_score,
           ifNull(signal_type, '') AS signal_type,
           market_regime
    FROM indicators.ads_stock_dashboard_daily
    WHERE ${whereDate}
      AND ifNull(composite_score, 0) >= ${min_score}
      AND ma_bull_score >= ${min_bull}
      AND ifNull(mfi_cont_5d, 0) >= ${min_mfi_cont}
      AND ifNull(sector_c1_rank, 0) >= ${min_sector_c1}
    ORDER BY composite_score DESC LIMIT ${limit}
  `);
  return NextResponse.json(rows);
}
