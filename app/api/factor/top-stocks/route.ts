import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/clickhouse';

/**
 * 候选池 TOP 股票详细因子 API
 * GET /api/factor/top-stocks
 * Query: date=YYYY-MM-DD&limit=20
 */
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const date = p.get('date');
  const limit = Number(p.get('limit') || 20);

  const whereDate = date
    ? `c.trade_date = '${date}'`
    : `c.trade_date = (SELECT max(trade_date) FROM indicators.ads_candidate_pool_daily)`;

  try {
    const rows = await query(`
      SELECT
        c.trade_date AS trade_date,
        c.ts_code AS ts_code,
        ifNull(d.stock_name, c.ts_code) AS stock_name,
        c.market_regime AS market_regime,
        round(c.composite_score, 2) AS composite_score,
        round(c.a1_mfi_pct * 100, 2) AS a1_mfi_pct,
        c.a1_score AS a1_score, c.a2_score AS a2_score, c.a3_score AS a3_score, c.a4_score AS a4_score,
        c.b1_score AS b1_score, c.b2_score AS b2_score, c.b3_score AS b3_score, c.b4_score AS b4_score,
        c.c1_score AS c1_score, c.c3_score AS c3_score, c.c4_score AS c4_score,
        c.b1_momentum_20d AS b1_momentum_20d,
        ifNull(c.sector_code, '') AS sector_code,
        round(c.close_qfq, 2) AS close_qfq,
        ifNull(s.sector_name, c.sector_code) AS sector_name
      FROM indicators.ads_candidate_pool_daily c
      LEFT JOIN (
          SELECT ts_code, max(stock_name) AS stock_name
          FROM indicators.ads_stock_dashboard_daily
          GROUP BY ts_code
      ) d ON c.ts_code = d.ts_code
      LEFT JOIN (
          SELECT sector_code, any(sector_name) AS sector_name
          FROM indicators.dim_sector
          GROUP BY sector_code
      ) s ON c.sector_code = s.sector_code
      WHERE ${whereDate}
      ORDER BY c.composite_score DESC
      LIMIT ${limit}
    `);

    return NextResponse.json(rows);
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
