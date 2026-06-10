import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/clickhouse';

export async function GET(req: NextRequest) {
  const date = req.nextUrl.searchParams.get('date');
  const whereDate = date
    ? `s.trade_date = '${date}'`
    : `s.trade_date = (SELECT max(trade_date) FROM indicators.ads_factor_sector_daily)`;

  const rows = await query(`
    SELECT s.sector_code,
           ifNull(d.sector_name, s.sector_code) AS sector_name,
           s.c1_rank, s.c3_rank, s.c4_rank,
           round(s.c1_sfr * 100, 2) AS c1_sfr_pct,
           s.stock_count
    FROM indicators.ads_factor_sector_daily s
    LEFT JOIN indicators.dim_sector d ON s.sector_code = d.sector_code
    WHERE ${whereDate}
    ORDER BY s.c1_rank DESC, s.sector_code
  `);
  return NextResponse.json(rows);
}
