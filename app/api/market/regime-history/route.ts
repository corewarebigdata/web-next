import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/clickhouse';

export async function GET(req: NextRequest) {
  const days = Number(req.nextUrl.searchParams.get('days') || 20);
  const rows = await query(`
    SELECT trade_date, market_regime
    FROM indicators.ads_market_env
    ORDER BY trade_date DESC LIMIT ${days}
  `);
  return NextResponse.json(rows);
}
