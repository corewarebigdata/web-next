import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/clickhouse';

/**
 * 因子市场概览 API
 * GET /api/factor/market-overview
 * Query: start=YYYY-MM-DD&end=YYYY-MM-DD
 */
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const start = p.get('start');
  const end = p.get('end');

  const defaultEnd = new Date().toISOString().split('T')[0];
  const defaultStart = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  const startDate = start || defaultStart;
  const endDate = end || defaultEnd;

  try {
    // 1. 市场状态分布
    const regimeDist = await query(`
      SELECT 
        market_regime AS regime,
        count() AS cnt,
        round(count() / sum(count()) OVER () * 100, 1) AS pct
      FROM indicators.ads_market_env
      WHERE trade_date >= '${startDate}' AND trade_date <= '${endDate}'
      GROUP BY market_regime
      ORDER BY cnt DESC
    `);

    // 2. 资金因子统计 (A系列)
    const capitalFactorStats = await query(`
      SELECT 
        trade_date AS date,
        round(avg(a1_mfi_pct) * 100, 2) AS avg_a1,
        round(avg(a2_rfi_pct) * 100, 2) AS avg_a2,
        round(avg(a3_mfi_cont_5d) * 100, 2) AS avg_a3,
        round(avg(a4_pv_diverge_5d) * 100, 2) AS avg_a4
      FROM indicators.ads_factor_stock_daily
      WHERE trade_date >= '${startDate}' AND trade_date <= '${endDate}'
        AND a1_mfi_pct IS NOT NULL
      GROUP BY trade_date
      ORDER BY trade_date
    `);

    // 3. 动量因子统计 (B系列)
    const momentumFactorStats = await query(`
      SELECT 
        trade_date AS date,
        round(avg(b1_momentum_20d), 2) AS avg_b1,
        round(avg(b2_ma_bull_score) / 2.0 * 100, 1) AS avg_b2,
        round(avg(b3_rel_strength), 2) AS avg_b3,
        round(avg(b4_limit_up_10d), 1) AS avg_b4
      FROM indicators.ads_factor_stock_daily
      WHERE trade_date >= '${startDate}' AND trade_date <= '${endDate}'
        AND b1_momentum_20d IS NOT NULL
      GROUP BY trade_date
      ORDER BY trade_date
    `);

    // 4. 板块因子统计 (C系列)
    const sectorFactorStats = await query(`
      SELECT 
        trade_date AS date,
        round(avg(c1_sfr) / 10.0, 2) AS avg_c1,
        round(avg(c3_shf) * 100, 1) AS avg_c3,
        round(avg(c4_mbf) * 100, 1) AS avg_c4
      FROM indicators.ads_factor_sector_daily
      WHERE trade_date >= '${startDate}' AND trade_date <= '${endDate}'
        AND c1_sfr IS NOT NULL
      GROUP BY trade_date
      ORDER BY trade_date
    `);

    // 5. 候选池统计
    const candidateStats = await query(`
      SELECT 
        trade_date AS date,
        count() AS pool_count,
        round(avg(composite_score), 2) AS avg_score,
        round(max(composite_score), 2) AS top_score
      FROM indicators.ads_candidate_pool_daily
      WHERE trade_date >= '${startDate}' AND trade_date <= '${endDate}'
      GROUP BY trade_date
      ORDER BY trade_date
    `);

    // 6. 最新市场状态
    const latestRegime = await query(`
      SELECT 
        trade_date AS date,
        market_regime AS regime,
        regime_reason AS reason,
        round(f01_rise_pct, 3) AS f01,
        f02_limit_up AS f02,
        round(f07_mfi_avg, 2) AS f07
      FROM indicators.ads_market_env
      ORDER BY trade_date DESC
      LIMIT 1
    `);

    // 7. 成交额/市场活跃度
    const marketActivity = await query(`
      SELECT 
        trade_date AS date,
        round(sum(amount) / 100000000.0, 2) AS total_amount,
        round(countIf(pct_chg > 0) / count() * 100, 1) AS rise_pct,
        countIf(is_limit_up = 1) AS limit_up,
        countIf(is_limit_down = 1) AS limit_down
      FROM indicators.dwd_stock_quote_daily
      WHERE trade_date >= '${startDate}' AND trade_date <= '${endDate}'
        AND vol > 0 AND close > 0
      GROUP BY trade_date
      ORDER BY trade_date
    `);

    // 8. 板块TOP5
    const sectorTop5 = await query(`
      SELECT 
        sector_code,
        round(avg(c1_sfr) / 10.0, 2) AS avg_c1,
        count() AS cnt
      FROM indicators.ads_factor_sector_daily
      WHERE trade_date >= '${startDate}' AND trade_date <= '${endDate}'
        AND c1_sfr IS NOT NULL
      GROUP BY sector_code
      ORDER BY avg_c1 DESC
      LIMIT 5
    `);

    return NextResponse.json({
      regime_dist: regimeDist,
      capital_factors: capitalFactorStats,
      momentum_factors: momentumFactorStats,
      sector_factors: sectorFactorStats,
      candidate_stats: candidateStats,
      latest_regime: latestRegime[0] || null,
      market_activity: marketActivity,
      sector_top5: sectorTop5,
      date_range: { start: startDate, end: endDate },
    });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
