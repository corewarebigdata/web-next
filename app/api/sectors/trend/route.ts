import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/clickhouse';

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const sector_code = p.get('sector_code');
  const days = Number(p.get('days') || 20);
  if (!sector_code) return NextResponse.json({ error: 'sector_code required' }, { status: 400 });

  const rows = await query(`
    SELECT trade_date, c1_sfr, c1_rank, c3_rank, c4_rank
    FROM indicators.ads_factor_sector_daily
    WHERE sector_code = '${sector_code}'
    ORDER BY trade_date DESC LIMIT ${days}
  `);
  return NextResponse.json(rows);
}
