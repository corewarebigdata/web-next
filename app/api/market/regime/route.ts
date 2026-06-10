import { NextResponse } from 'next/server';
import { query } from '@/lib/clickhouse';

export async function GET() {
  const rows = await query(`
    SELECT trade_date, market_regime, raw_regime, regime_days, regime_reason
    FROM indicators.ads_market_env
    ORDER BY trade_date DESC LIMIT 1
  `);
  return NextResponse.json(rows[0] ?? {
    trade_date: 'N/A', market_regime: 'RANGE', raw_regime: 'RANGE',
    regime_days: 0, regime_reason: '',
  });
}
