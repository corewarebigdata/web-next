/** 市场状态颜色 */
export const REGIME_COLOR: Record<string, string> = {
  TREND: '#4caf50',
  RANGE: '#2196f3',
  RISK: '#f44336',
};

export const REGIME_LABEL: Record<string, string> = {
  TREND: '趋势市',
  RANGE: '震荡市',
  RISK: '风险市',
};

/** 涨跌色 (中国: 红涨绿跌) */
export const COLOR_UP = '#ef232a';
export const COLOR_DOWN = '#14b143';

/** 决策类型 */
export const VERDICT_COLOR: Record<string, string> = {
  BUY: '#4caf50',
  WATCH: '#ff9800',
  AVOID: '#f44336',
};
export const VERDICT_LABEL: Record<string, string> = {
  BUY: '介入',
  WATCH: '观察',
  AVOID: '回避',
};

/** 因子评分权重 (11个) */
export const SCORE_WEIGHTS: Record<string, { label: string; weight: number; color: string }> = {
  a1_score: { label: 'A1 主力MFI', weight: 0.05, color: '#4fc3f7' },
  a2_score: { label: 'A2 散户RFI', weight: 0.05, color: '#81d4fa' },
  a3_score: { label: 'A3 持续流入', weight: 0.15, color: '#29b6f6' },
  a4_score: { label: 'A4 量价背离', weight: 0.05, color: '#03a9f4' },
  b1_score: { label: 'B1 动量', weight: 0.15, color: '#ffb74d' },
  b2_score: { label: 'B2 均线', weight: 0.20, color: '#ffa726' },
  b3_score: { label: 'B3 相对强度', weight: 0.10, color: '#ff9800' },
  b4_score: { label: 'B4 涨停', weight: 0.05, color: '#fb8c00' },
  c1_score: { label: 'C1 板块资金', weight: 0.10, color: '#ce93d8' },
  c3_score: { label: 'C3 板块扩散', weight: 0.05, color: '#ba68c8' },
  c4_score: { label: 'C4 板块动量', weight: 0.05, color: '#ab47bc' },
};

/** 市场特征名称 (F01-F13) */
export const FEATURE_NAMES: Record<string, string> = {
  f01_rise_pct: 'F01 上涨股比例',
  f02_limit_up: 'F02 涨停数',
  f03_limit_down: 'F03 跌停数',
  f04_amount_bn: 'F04 成交额(万亿)',
  f05_amount_ratio: 'F05 量比',
  f06_mfi_stock_pct: 'F06 主力净流入占比',
  f07_mfi_avg: 'F07 市场MFI均值',
  f10_sector_rotation: 'F10 板块轮动强度',
  f11_high_vol_pct: 'F11 异常放量股比例',
  f12_rise_5d_avg: 'F12 5日均上涨比例',
  f13_new_high_pct: 'F13 创新高股比例',
};

/** 特征归一化最大值 (雷达图用) */
export const FEATURE_MAX: Record<string, number> = {
  f01_rise_pct: 1.0,
  f02_limit_up: 200,
  f03_limit_down: 200,
  f04_amount_bn: 2.0,
  f05_amount_ratio: 2.0,
  f06_mfi_stock_pct: 1.0,
  f07_mfi_avg: 10.0,
  f10_sector_rotation: 5.0,
  f11_high_vol_pct: 0.5,
  f12_rise_5d_avg: 1.0,
  f13_new_high_pct: 0.3,
};

/** ODS 表映射 */
export const ODS_TABLES: Record<string, string> = {
  daily: 'indicators.ods_tushare_daily',
  daily_basic: 'indicators.ods_tushare_daily_basic',
  moneyflow: 'indicators.ods_tushare_moneyflow',
  weekly: 'indicators.ods_tushare_weekly',
  monthly: 'indicators.ods_tushare_monthly',
  adj_factor: 'indicators.ods_tushare_adj_factor',
  stk_limit: 'indicators.ods_tushare_stk_limit',
  index_daily: 'indicators.ods_tushare_index_daily',
  index_weight: 'indicators.ods_tushare_index_weight',
  income: 'indicators.ods_tushare_income',
  balancesheet: 'indicators.ods_tushare_balancesheet',
  cashflow: 'indicators.ods_tushare_cashflow',
  fina_indicator: 'indicators.ods_tushare_fina_indicator',
  fund_nav: 'indicators.ods_tushare_fund_nav',
  fund_share: 'indicators.ods_tushare_fund_share',
};
