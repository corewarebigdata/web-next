/**
 * macro_state adapter v1.2
 * Reads /api/macro-state/latest from the ClickHouse-backed Next API.
 */

export interface Indicator {
  value: number | null;
  month: string;
  score: number;
  unit?: string;
}

export interface HistoryPoint {
  month: string;
  value: number;
}

export interface MacroState {
  generated_at: string;
  stat_date: string;
  indicators: {
    pmi_manufacturing: Indicator;
    cpi_yoy: Indicator;
    ppi_yoy: Indicator;
    m1_yoy: Indicator;
    m2_yoy: Indicator;
    social_financing_yoy: Indicator;
  };
  scores: {
    growth_score: number;
    inflation_score: number;
    credit_score: number;
    liquidity_score: number;
    risk_score: number;
  };
  state_code: string;
  state_name: string;
  equity_implication: string;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  transition_flag?: boolean;
  regime_probs?: Record<string, number>;
  dimension_details?: Record<string, {
    score: number;
    components: Array<{
      indicator: string;
      weight: number;
      zscore: number;
      score: number;
    }>;
  }>;
  history?: {
    pmi_manufacturing?: HistoryPoint[];
    cpi_yoy?: HistoryPoint[];
    ppi_yoy?: HistoryPoint[];
    m1_yoy?: HistoryPoint[];
    m2_yoy?: HistoryPoint[];
    social_financing_yoy?: HistoryPoint[];
  };
  state_history?: Array<{
    stat_date: string;
    state_code: string;
    growth_score: number;
    inflation_score: number;
    credit_score: number;
    liquidity_score: number;
    risk_score: number;
  }>;
  scoring_engine_version?: string;
  pbc_liquidity?: {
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
    operations: Array<{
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
    }>;
  } | null;
  pbc_liquidity_history?: Array<{
    stat_date: string;
    inject_amount_billion: number;
    maturity_amount_billion: number;
    net_amount_billion: number;
    reverse_repo_net_billion: number;
    mlf_net_billion: number;
    treasury_net_billion: number;
    liquidity_alert_level: string;
    source_count: number;
  }>;
}

export async function loadMacroState(): Promise<MacroState> {
  const base = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
  const url = `${base}/api/macro-state/latest`;

  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();

  return {
    generated_at: data.generated_at ?? '',
    stat_date: data.stat_date ?? '',
    indicators: {
      pmi_manufacturing: {
        value: data.indicators?.pmi_manufacturing?.value ?? null,
        month: data.indicators?.pmi_manufacturing?.month ?? '-',
        score: data.indicators?.pmi_manufacturing?.score ?? 0,
        unit: '%',
      },
      cpi_yoy: {
        value: data.indicators?.cpi_yoy?.value ?? null,
        month: data.indicators?.cpi_yoy?.month ?? '-',
        score: data.indicators?.cpi_yoy?.score ?? 0,
        unit: '%',
      },
      ppi_yoy: {
        value: data.indicators?.ppi_yoy?.value ?? null,
        month: data.indicators?.ppi_yoy?.month ?? '-',
        score: data.indicators?.ppi_yoy?.score ?? 0,
        unit: '%',
      },
      m1_yoy: {
        value: data.indicators?.m1_yoy?.value ?? null,
        month: data.indicators?.m1_yoy?.month ?? '-',
        score: data.indicators?.m1_yoy?.score ?? 0,
        unit: '%',
      },
      m2_yoy: {
        value: data.indicators?.m2_yoy?.value ?? null,
        month: data.indicators?.m2_yoy?.month ?? '-',
        score: data.indicators?.m2_yoy?.score ?? 0,
        unit: '%',
      },
      social_financing_yoy: {
        value: data.indicators?.social_financing_yoy?.value ?? null,
        month: data.indicators?.social_financing_yoy?.month ?? '-',
        score: data.indicators?.social_financing_yoy?.score ?? 0,
        unit: '%',
      },
    },
    scores: {
      growth_score: data.scores?.growth_score ?? 0,
      inflation_score: data.scores?.inflation_score ?? 0,
      credit_score: data.scores?.credit_score ?? 0,
      liquidity_score: data.scores?.liquidity_score ?? 0,
      risk_score: data.scores?.risk_score ?? 0,
    },
    state_code: data.state_code ?? 'S3',
    state_name: data.state_name ?? '',
    equity_implication: data.equity_implication ?? '',
    confidence: data.confidence ?? 'MEDIUM',
    transition_flag: Boolean(data.transition_flag),
    regime_probs: data.regime_probs,
    dimension_details: data.dimension_details,
    history: {
      pmi_manufacturing: data.history?.pmi_manufacturing ?? [],
      cpi_yoy: data.history?.cpi_yoy ?? [],
      ppi_yoy: data.history?.ppi_yoy ?? [],
      m1_yoy: data.history?.m1_yoy ?? [],
      m2_yoy: data.history?.m2_yoy ?? [],
      social_financing_yoy: data.history?.social_financing_yoy ?? [],
    },
    state_history: data.state_history ?? [],
    scoring_engine_version: data.scoring_engine_version,
    pbc_liquidity: data.pbc_liquidity,
    pbc_liquidity_history: data.pbc_liquidity_history ?? [],
  };
}
