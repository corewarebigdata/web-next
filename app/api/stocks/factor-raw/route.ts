import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/clickhouse';

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const ts_code = p.get('ts_code');
  const start = p.get('start');
  const end = p.get('end');
  if (!ts_code || !start || !end) {
    return NextResponse.json({ error: 'ts_code, start, end required' }, { status: 400 });
  }
  const rows = await query(`
    SELECT trade_date,
           pct_chg, amplitude, open_ret, tail_ret, upper_shadow, lower_shadow,
           turnover_rate, volume_ratio,
           mom_5d, mom_10d, mom_20d, mom_60d,
           vol_ratio_5d, vol_ratio_10d, vol_ratio_20d,
           turnover_avg_5d, turnover_avg_20d, drawdown_20d,
           ma5, ma10, ma20, ma60, ma_bull_score, ma20_dev,
           macd_hist, macd_cross, rsi14, rsi_oversold, rsi_overbought,
           boll_pct, boll_width, kdj_j, obv_chg_5d,
           mfi, rfi, super_mfi, large_mfi, mfi_cont_5d, mfi_sum_5d, mf_diverge
    FROM indicators.ads_factor_raw_daily
    WHERE ts_code = '${ts_code}'
      AND trade_date >= '${start}' AND trade_date <= '${end}'
    ORDER BY trade_date
  `);
  return NextResponse.json(rows);
}
