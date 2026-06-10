import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/clickhouse';

export async function GET(req: NextRequest) {
  const days = Number(req.nextUrl.searchParams.get('days') || 60);
  const rows = await query(`
    SELECT trade_date,
           f01_rise_pct, f02_limit_up, f03_limit_down, f04_amount_bn,
           f05_amount_ratio, f06_mfi_stock_pct, f07_mfi_avg,
           f10_sector_rotation, f11_high_vol_pct, f12_rise_5d_avg,
           f13_new_high_pct
    FROM indicators.ads_market_env_feature_daily
    ORDER BY trade_date DESC LIMIT ${days}
  `);
  return NextResponse.json(rows);
}
