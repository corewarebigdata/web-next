import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/clickhouse';

export async function GET(req: NextRequest) {
  const days = Number(req.nextUrl.searchParams.get('days') || 120);
  const rows = await query(`
    SELECT trade_date, market_regime, raw_regime, regime_days, regime_reason,
           f01_rise_pct, f02_limit_up, f03_limit_down, f04_amount_bn,
           f05_amount_ratio, f07_mfi_avg
    FROM indicators.ads_market_env
    ORDER BY trade_date DESC LIMIT ${days}
  `);
  return NextResponse.json(rows);
}
