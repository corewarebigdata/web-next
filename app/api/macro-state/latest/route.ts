import { NextResponse } from 'next/server';
import { Buffer } from 'buffer';
import { query } from '@/lib/clickhouse';

type LatestRow = {
  month: string;
  value: number | null;
};

type HistoryRow = {
  month: string;
  value: number | null;
};

type StateRow = {
  stat_date: string;
  state_code: string;
  state_name: string;
  growth_score: number;
  inflation_score: number;
  credit_score: number;
  liquidity_score: number;
  risk_score: number;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  computed_at: string;
};

type StateHistoryRow = {
  stat_date: string;
  state_code: string;
  growth_score: number;
  inflation_score: number;
  credit_score: number;
  liquidity_score: number;
  risk_score: number;
};

type PbcLiquidityRow = {
  stat_date: string;
  inject_amount_billion: number;
  maturity_amount_billion: number;
  net_amount_billion: number;
  reverse_repo_net_billion: number;
  mlf_net_billion: number;
  treasury_net_billion: number;
  liquidity_alert_level: string;
  liquidity_alert_text: string;
  source_count: number;
  source_urls: string[];
};

type PbcLiquidityOperationRow = {
  trade_date: string;
  tool_type: string;
  operation_direction: string;
  operation_amount_billion: number;
  maturity_amount_billion: number;
  net_amount_billion: number;
  term_days: number | null;
  rate: number | null;
  source_title: string;
  source_url: string;
  source_publish_time: string | null;
};

type PbcLiquidityHistoryRow = {
  stat_date: string;
  inject_amount_billion: number;
  maturity_amount_billion: number;
  net_amount_billion: number;
  reverse_repo_net_billion: number;
  mlf_net_billion: number;
  treasury_net_billion: number;
  liquidity_alert_level: string;
  source_count: number;
};

function scorePmi(value: number | null) {
  if (value === null) return 0;
  if (value >= 51) return 1;
  if (value >= 50) return 0;
  if (value >= 49) return -1;
  return -2;
}

function scoreCpi(value: number | null) {
  if (value === null) return 0;
  if (value > 3) return 2;
  if (value > 1.5) return 1;
  if (value > 0) return 0;
  if (value > -1) return -1;
  return -2;
}

function scorePpi(value: number | null) {
  if (value === null) return 0;
  if (value > 0) return 1;
  if (value > -5) return 0;
  return -1;
}

function scoreSocialFinancing(value: number | null) {
  if (value === null) return 0;
  if (value > 0) return 1;
  if (value > -5) return 0;
  return -1;
}

function scoreM2(value: number | null) {
  if (value === null) return 0;
  if (value > 12) return 2;
  if (value > 9) return 1;
  if (value > 6) return 0;
  return -1;
}

function normalizeHistory(rows: HistoryRow[]) {
  return rows
    .filter((row) => row.value !== null)
    .map((row) => ({ month: row.month, value: Number(row.value) }))
    .reverse();
}

async function latest(sql: string) {
  const rows = await query<LatestRow>(sql);
  return rows[0] ?? { month: '-', value: null };
}

async function history(sql: string) {
  return normalizeHistory(await query<HistoryRow>(sql));
}

async function optionalQuery<T = Record<string, unknown>>(sql: string): Promise<T[]> {
  try {
    return await query<T>(sql);
  } catch {
    return [];
  }
}

function fixMojibake(value: string) {
  const hasLatin1Bytes = Array.from(value).some((char) => {
    const code = char.charCodeAt(0);
    return code >= 0x80 && code <= 0xff;
  });
  if (!hasLatin1Bytes) return value;
  try {
    const fixed = Buffer.from(value, 'latin1').toString('utf8');
    return fixed.includes('\uFFFD') ? value : fixed;
  } catch {
    return value;
  }
}

export async function GET() {
  try {
    const [
      stateRows,
      stateHistory,
      pmi,
      cpi,
      ppi,
      sf,
      m1m2,
      pmiHistory,
      cpiHistory,
      ppiHistory,
      sfHistory,
      m1History,
      m2History,
      pbcLiquidityRows,
      pbcLiquidityOperations,
      pbcLiquidityHistory,
    ] = await Promise.all([
      query<StateRow>(`
        SELECT
          toString(stat_date) AS stat_date,
          state_code,
          state_name,
          growth_score,
          inflation_score,
          credit_score,
          liquidity_score,
          risk_score,
          confidence,
          toString(computed_at) AS computed_at
        FROM indicators.ads_macro_state_daily
        ORDER BY stat_date DESC, computed_at DESC
        LIMIT 1
      `),
      query<StateHistoryRow>(`
        SELECT
          toString(stat_date) AS stat_date,
          argMax(state_code, computed_at) AS state_code,
          argMax(growth_score, computed_at) AS growth_score,
          argMax(inflation_score, computed_at) AS inflation_score,
          argMax(credit_score, computed_at) AS credit_score,
          argMax(liquidity_score, computed_at) AS liquidity_score,
          argMax(risk_score, computed_at) AS risk_score
        FROM indicators.ads_macro_state_daily
        GROUP BY stat_date
        ORDER BY stat_date ASC
      `),
      latest(`
        SELECT stat_month AS month, argMax(pmi_value, created_at) AS value
        FROM indicators.ods_macro_pmi_monthly
        WHERE pmi_type = 'manufacturing' AND pmi_value IS NOT NULL
        GROUP BY stat_month
        ORDER BY stat_month DESC
        LIMIT 1
      `),
      latest(`
        SELECT stat_month AS month, argMax(cpi_yoy, created_at) AS value
        FROM indicators.ods_macro_cpi_monthly
        WHERE cpi_yoy IS NOT NULL
        GROUP BY stat_month
        ORDER BY stat_month DESC
        LIMIT 1
      `),
      latest(`
        SELECT stat_month AS month, argMax(ppi_yoy, created_at) AS value
        FROM indicators.ods_macro_ppi_monthly
        WHERE ppi_yoy IS NOT NULL
        GROUP BY stat_month
        ORDER BY stat_month DESC
        LIMIT 1
      `),
      latest(`
        SELECT stat_month AS month, argMax(sf_yoy, created_at) AS value
        FROM indicators.ods_macro_social_financing_monthly
        WHERE sf_yoy IS NOT NULL
        GROUP BY stat_month
        ORDER BY stat_month DESC
        LIMIT 1
      `),
      query<{ month: string; m1_value: number | null; m2_value: number | null }>(`
        SELECT
          stat_month AS month,
          argMax(m1_yoy, created_at) AS m1_value,
          argMax(m2_yoy, created_at) AS m2_value
        FROM indicators.ods_macro_m2_monthly
        WHERE m2_yoy IS NOT NULL
        GROUP BY stat_month
        ORDER BY stat_month DESC
        LIMIT 1
      `),
      history(`
        SELECT stat_month AS month, argMax(pmi_value, created_at) AS value
        FROM indicators.ods_macro_pmi_monthly
        WHERE pmi_type = 'manufacturing' AND pmi_value IS NOT NULL
        GROUP BY stat_month
        ORDER BY stat_month DESC
        LIMIT 120
      `),
      history(`
        SELECT stat_month AS month, argMax(cpi_yoy, created_at) AS value
        FROM indicators.ods_macro_cpi_monthly
        WHERE cpi_yoy IS NOT NULL
        GROUP BY stat_month
        ORDER BY stat_month DESC
        LIMIT 120
      `),
      history(`
        SELECT stat_month AS month, argMax(ppi_yoy, created_at) AS value
        FROM indicators.ods_macro_ppi_monthly
        WHERE ppi_yoy IS NOT NULL
        GROUP BY stat_month
        ORDER BY stat_month DESC
        LIMIT 120
      `),
      history(`
        SELECT stat_month AS month, argMax(sf_yoy, created_at) AS value
        FROM indicators.ods_macro_social_financing_monthly
        WHERE sf_yoy IS NOT NULL
        GROUP BY stat_month
        ORDER BY stat_month DESC
        LIMIT 120
      `),
      history(`
        SELECT stat_month AS month, argMax(m1_yoy, created_at) AS value
        FROM indicators.ods_macro_m2_monthly
        WHERE m1_yoy IS NOT NULL
        GROUP BY stat_month
        ORDER BY stat_month DESC
        LIMIT 120
      `),
      history(`
        SELECT stat_month AS month, argMax(m2_yoy, created_at) AS value
        FROM indicators.ods_macro_m2_monthly
        WHERE m2_yoy IS NOT NULL
        GROUP BY stat_month
        ORDER BY stat_month DESC
        LIMIT 120
      `),
      optionalQuery<PbcLiquidityRow>(`
        SELECT
          toString(stat_date) AS stat_date,
          inject_amount_billion,
          maturity_amount_billion,
          net_amount_billion,
          reverse_repo_net_billion,
          mlf_net_billion,
          treasury_net_billion,
          liquidity_alert_level,
          liquidity_alert_text,
          source_count,
          source_urls
        FROM (
          SELECT *
          FROM indicators.ads_macro_liquidity_daily
          WHERE stat_date <= today()
          ORDER BY stat_date DESC, computed_at DESC
          LIMIT 1
        )
      `),
      optionalQuery<PbcLiquidityOperationRow>(`
        WITH (
          SELECT toDate(max(stat_date))
          FROM indicators.ads_macro_liquidity_daily FINAL
          WHERE stat_date <= today()
        ) AS latest_day
        SELECT
          toString(event_date) AS trade_date,
          tool_type,
          operation_direction,
          operation_amount_billion,
          maturity_amount_billion,
          net_amount_billion,
          term_days,
          rate,
          source_title,
          source_url,
          ifNull(toString(source_publish_time), '') AS source_publish_time
        FROM (
          SELECT
            trade_date AS event_date,
            tool_type,
            operation_direction,
            operation_amount_billion,
            maturity_amount_billion,
            net_amount_billion,
            term_days,
            rate,
            source_title,
            source_url,
            source_publish_time
          FROM indicators.ods_macro_pbc_liquidity_operation_daily FINAL
          WHERE trade_date = latest_day

          UNION ALL

          SELECT
            due_date AS event_date,
            tool_type,
            'maturity' AS operation_direction,
            0 AS operation_amount_billion,
            op_amount AS maturity_amount_billion,
            -op_amount AS net_amount_billion,
            term_days,
            rate,
            concat(source_title, ' maturity') AS source_title,
            source_url,
            source_publish_time
          FROM (
            SELECT
              addDays(trade_date, assumeNotNull(term_days)) AS due_date,
              tool_type,
              operation_amount_billion AS op_amount,
              term_days,
              rate,
              source_title,
              source_url,
              source_publish_time
            FROM indicators.ods_macro_pbc_liquidity_operation_daily FINAL
            WHERE term_days IS NOT NULL
              AND operation_amount_billion > 0
          )
          WHERE due_date = latest_day
        )
        ORDER BY source_publish_time DESC, source_url
        LIMIT 50
      `),
      optionalQuery<PbcLiquidityHistoryRow>(`
        SELECT
          toString(stat_date) AS stat_date,
          argMax(inject_amount_billion, computed_at) AS inject_amount_billion,
          argMax(maturity_amount_billion, computed_at) AS maturity_amount_billion,
          argMax(net_amount_billion, computed_at) AS net_amount_billion,
          argMax(reverse_repo_net_billion, computed_at) AS reverse_repo_net_billion,
          argMax(mlf_net_billion, computed_at) AS mlf_net_billion,
          argMax(treasury_net_billion, computed_at) AS treasury_net_billion,
          argMax(liquidity_alert_level, computed_at) AS liquidity_alert_level,
          argMax(source_count, computed_at) AS source_count
        FROM (
          SELECT *
          FROM indicators.ads_macro_liquidity_daily
          WHERE stat_date >= today() - 3650
            AND stat_date <= today()
        )
        GROUP BY stat_date
        ORDER BY stat_date ASC
      `),
    ]);

    const state = stateRows[0];
    const money = m1m2[0] ?? { month: '-', m1_value: null, m2_value: null };
    const pbcLiquidity = pbcLiquidityRows[0] ?? null;
    const normalizedPbcLiquidityOperations = pbcLiquidityOperations.map((row) => ({
      ...row,
      source_title: fixMojibake(row.source_title),
    }));

    return NextResponse.json({
      generated_at: new Date().toISOString(),
      stat_date: state?.stat_date ?? '',
      indicators: {
        pmi_manufacturing: {
          value: pmi.value,
          month: pmi.month,
          score: scorePmi(pmi.value),
          unit: '%',
        },
        cpi_yoy: {
          value: cpi.value,
          month: cpi.month,
          score: scoreCpi(cpi.value),
          unit: '%',
        },
        ppi_yoy: {
          value: ppi.value,
          month: ppi.month,
          score: scorePpi(ppi.value),
          unit: '%',
        },
        m1_yoy: {
          value: money.m1_value,
          month: money.month,
          score: money.m1_value === null ? 0 : Number((money.m1_value / 8).toFixed(2)),
          unit: '%',
        },
        m2_yoy: {
          value: money.m2_value,
          month: money.month,
          score: scoreM2(money.m2_value),
          unit: '%',
        },
        social_financing_yoy: {
          value: sf.value,
          month: sf.month,
          score: scoreSocialFinancing(sf.value),
          unit: '%',
        },
      },
      scores: {
        growth_score: state?.growth_score ?? scorePmi(pmi.value),
        inflation_score: state?.inflation_score ?? scoreCpi(cpi.value),
        credit_score: state?.credit_score ?? scoreSocialFinancing(sf.value),
        liquidity_score: state?.liquidity_score ?? scoreM2(money.m2_value),
        risk_score: state?.risk_score ?? scorePpi(ppi.value),
      },
      state_code: state?.state_code ?? 'S6',
      state_name: state?.state_name ?? '',
      equity_implication: '',
      confidence: state?.confidence ?? 'MEDIUM',
      transition_flag: false,
      regime_probs: undefined,
      dimension_details: undefined,
      history: {
        pmi_manufacturing: pmiHistory,
        cpi_yoy: cpiHistory,
        ppi_yoy: ppiHistory,
        m1_yoy: m1History,
        m2_yoy: m2History,
        social_financing_yoy: sfHistory,
      },
      state_history: stateHistory,
      pbc_liquidity: pbcLiquidity
        ? {
            ...pbcLiquidity,
            operations: normalizedPbcLiquidityOperations,
          }
        : null,
      pbc_liquidity_history: pbcLiquidityHistory,
      scoring_engine_version: 'clickhouse-api',
      data_source: 'clickhouse',
    });
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
