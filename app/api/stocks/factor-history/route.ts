import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/clickhouse';

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const ts_code = p.get('ts_code');
  const days = Number(p.get('days') || 60);
  if (!ts_code) return NextResponse.json({ error: 'ts_code required' }, { status: 400 });

  const rows = await query(`
    SELECT trade_date,
           a1_mfi_pct, a2_rfi_pct, a3_mfi_cont_5d, a4_pv_diverge_5d,
           b1_momentum_20d, b2_ma_bull_score, b3_rel_strength, b4_limit_up_10d
    FROM indicators.ads_factor_stock_daily
    WHERE ts_code = '${ts_code}'
    ORDER BY trade_date DESC LIMIT ${days}
  `);
  return NextResponse.json(rows);
}
