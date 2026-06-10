/**
 * 数据血缘关系静态数据定义
 * 包含：节点、边、表格详情
 */

export interface LineageNode {
  id: string;
  name: string;
  layer: 'api' | 'ods' | 'dwd' | 'dim' | 'ads' | 'factor';
  x: number;
  y: number;
  rows?: string;
  updateMode?: string;
  description?: string;
}

export interface LineageEdge {
  source: string;
  target: string;
}

export interface LineageTableDetail {
  id: string;
  layer: string;
  tableName: string;
  upstream: string;
  description: string;
  rows: string;
  updateMode: string;
}

/**
 * ECharts Graph 节点数据
 * 5列布局：API → ODS → DIM/DWD → ADS → Factor/Portfolio
 */
export const LINEAGE_NODES: LineageNode[] = [
  // ========== API 层（6个域）==========
  { id: 'api_stock', name: '股票数据\n(stock)', layer: 'api', x: 0, y: 0 },
  { id: 'api_index', name: '指数数据\n(index)', layer: 'api', x: 0, y: 80 },
  { id: 'api_fund', name: '基金数据\n(fund)', layer: 'api', x: 0, y: 160 },
  { id: 'api_finance', name: '财务数据\n(finance)', layer: 'api', x: 0, y: 240 },
  { id: 'api_trade', name: '交易数据\n(trade)', layer: 'api', x: 0, y: 320 },
  { id: 'api_industry', name: '行业分类\n(industry)', layer: 'api', x: 0, y: 400 },

  // ========== ODS 层（按域聚合）==========
  { id: 'ods_stock', name: 'ODS 股票行情', layer: 'ods', x: 300, y: 0, rows: '11.6M', updateMode: '增量' },
  { id: 'ods_index', name: 'ODS 指数', layer: 'ods', x: 300, y: 80, rows: '0.8M', updateMode: '增量' },
  { id: 'ods_fund', name: 'ODS 基金', layer: 'ods', x: 300, y: 160, rows: '1.2M', updateMode: '增量' },
  { id: 'ods_finance', name: 'ODS 财务', layer: 'ods', x: 300, y: 240, rows: '0.5M', updateMode: '增量' },
  { id: 'ods_trade', name: 'ODS 交易', layer: 'ods', x: 300, y: 320, rows: '0.1M', updateMode: '增量/全量' },
  { id: 'ods_industry', name: 'ODS 行业成分', layer: 'ods', x: 300, y: 400, rows: '0.3M', updateMode: '全量' },

  // ========== DIM/DWD 层（5张表）==========
  { id: 'dim_stock_info', name: 'dim_stock_info', layer: 'dim', x: 600, y: 0, rows: '5.7K', updateMode: '全量' },
  { id: 'dim_sector', name: 'dim_sector', layer: 'dim', x: 600, y: 60, rows: '222', updateMode: '全量' },
  { id: 'dwd_stock_quote', name: 'dwd_stock_quote_daily', layer: 'dwd', x: 600, y: 140, rows: '11.6M', updateMode: '增量' },
  { id: 'dwd_moneyflow', name: 'dwd_moneyflow_daily', layer: 'dwd', x: 600, y: 220, rows: '10M+', updateMode: '增量' },
  { id: 'dwd_sector_member', name: 'dwd_sector_member_daily', layer: 'dwd', x: 600, y: 300, rows: '1.3M+', updateMode: '增量' },

  // ========== ADS 层（7张表）==========
  { id: 'ads_market_feature', name: 'ads_market_env_feature_daily', layer: 'ads', x: 900, y: 0, rows: '2.9K', updateMode: '增量' },
  { id: 'ads_market_env', name: 'ads_market_env', layer: 'ads', x: 900, y: 70, rows: '2.9K', updateMode: '增量' },
  { id: 'ads_factor_stock', name: 'ads_factor_stock_daily', layer: 'ads', x: 900, y: 140, rows: '11.6M', updateMode: '增量' },
  { id: 'ads_factor_sector', name: 'ads_factor_sector_daily', layer: 'ads', x: 900, y: 220, rows: '412K', updateMode: '增量' },
  { id: 'ads_candidate_pool', name: 'ads_candidate_pool_daily', layer: 'ads', x: 900, y: 290, rows: '10M+', updateMode: '增量' },
  { id: 'ads_portfolio_target', name: 'ads_portfolio_target_daily', layer: 'ads', x: 900, y: 360, rows: '13K', updateMode: '增量' },
  { id: 'ads_signal_daily', name: 'ads_signal_daily', layer: 'ads', x: 900, y: 430, rows: '14K', updateMode: '增量' },

  // ========== 因子/组合层（输出）==========
  { id: 'factor_pool', name: '候选池', layer: 'factor', x: 1200, y: 140 },
  { id: 'factor_signal', name: '交易信号', layer: 'factor', x: 1200, y: 220 },
  { id: 'factor_portfolio', name: '目标持仓', layer: 'factor', x: 1200, y: 300 },
];

/**
 * ECharts Graph 边数据（层间连接）
 */
export const LINEAGE_EDGES: LineageEdge[] = [
  // API → ODS
  { source: 'api_stock', target: 'ods_stock' },
  { source: 'api_index', target: 'ods_index' },
  { source: 'api_fund', target: 'ods_fund' },
  { source: 'api_finance', target: 'ods_finance' },
  { source: 'api_trade', target: 'ods_trade' },
  { source: 'api_industry', target: 'ods_industry' },

  // ODS → DIM
  { source: 'ods_stock', target: 'dim_stock_info' },
  { source: 'ods_industry', target: 'dim_sector' },

  // ODS → DWD
  { source: 'ods_stock', target: 'dwd_stock_quote' },
  { source: 'ods_stock', target: 'dwd_moneyflow' },
  { source: 'ods_industry', target: 'dwd_sector_member' },

  // DWD → ADS（市场环境）
  { source: 'dwd_stock_quote', target: 'ads_market_feature' },
  { source: 'dwd_moneyflow', target: 'ads_market_feature' },
  { source: 'dwd_sector_member', target: 'ads_market_feature' },
  { source: 'ads_market_feature', target: 'ads_market_env' },

  // DWD → ADS（因子）
  { source: 'dwd_stock_quote', target: 'ads_factor_stock' },
  { source: 'dwd_moneyflow', target: 'ads_factor_stock' },
  { source: 'dwd_sector_member', target: 'ads_factor_stock' },
  { source: 'dwd_stock_quote', target: 'ads_factor_sector' },
  { source: 'dwd_moneyflow', target: 'ads_factor_sector' },
  { source: 'ads_factor_stock', target: 'ads_factor_sector' },

  // ADS → 候选池
  { source: 'ads_factor_stock', target: 'ads_candidate_pool' },
  { source: 'ads_factor_sector', target: 'ads_candidate_pool' },
  { source: 'ads_market_env', target: 'ads_candidate_pool' },
  { source: 'ads_candidate_pool', target: 'factor_pool' },

  // ADS → 组合/信号
  { source: 'ads_candidate_pool', target: 'ads_portfolio_target' },
  { source: 'ads_market_env', target: 'ads_portfolio_target' },
  { source: 'ads_portfolio_target', target: 'factor_signal' },
  { source: 'ads_portfolio_target', target: 'factor_portfolio' },
  { source: 'ads_candidate_pool', target: 'ads_signal_daily' },
];

/**
 * DIM/DWD/ADS 表详情（表格展示）
 */
export const LINEAGE_TABLE_DETAILS: LineageTableDetail[] = [
  // DIM
  {
    id: 'dim_stock_info',
    layer: 'DIM 维度层',
    tableName: 'dim_stock_info',
    upstream: 'ods_tushare_stock_basic',
    description: '股票基本信息快照，含名称/行业/上市状态/ST标记',
    rows: '~5,700',
    updateMode: '全量覆盖（每周一）',
  },
  {
    id: 'dim_sector',
    layer: 'DIM 维度层',
    tableName: 'dim_sector',
    upstream: 'ods_tushare_index_member',
    description: '申万板块列表，222个活跃板块，来自指数成分股聚合',
    rows: '~222',
    updateMode: '全量重建（每月1日）',
  },

  // DWD
  {
    id: 'dwd_stock_quote',
    layer: 'DWD 细节层',
    tableName: 'dwd_stock_quote_daily',
    upstream: 'daily+adj_factor+daily_basic+stk_limit+stock_basic',
    description: '前复权行情+估值指标+涨跌停价，核心行情宽表',
    rows: '11,593,773',
    updateMode: '增量（按trade_date）',
  },
  {
    id: 'dwd_moneyflow',
    layer: 'DWD 细节层',
    tableName: 'dwd_moneyflow_daily',
    upstream: 'ods_tushare_moneyflow+daily',
    description: '资金流向，含mfi_pct（主力占比）/rfi_pct（散户占比），A因子原料',
    rows: '>10,000,000',
    updateMode: '增量（按trade_date）',
  },
  {
    id: 'dwd_sector_member',
    layer: 'DWD 细节层',
    tableName: 'dwd_sector_member_daily',
    upstream: 'ods_tushare_index_member+trade_cal',
    description: '申万板块日频成分股快照（CROSS JOIN展开），覆盖率13.2%',
    rows: '>1,000,000',
    updateMode: '增量（按交易日）',
  },

  // ADS
  {
    id: 'ads_market_feature',
    layer: 'ADS 应用层',
    tableName: 'ads_market_env_feature_daily',
    upstream: 'dwd_stock_quote+dwd_moneyflow+dwd_sector_member+ods_index_daily',
    description: '14个市场特征F01-F14，包含涨跌停数/成交额/资金流/大盘跌幅等',
    rows: '2,957',
    updateMode: '增量（按trade_date）',
  },
  {
    id: 'ads_market_env',
    layer: 'ADS 应用层',
    tableName: 'ads_market_env',
    upstream: 'ads_market_env_feature_daily',
    description: '市场状态机（TREND/RANGE/RISK三态），含2日滞后逻辑',
    rows: '2,957',
    updateMode: '增量（按trade_date）',
  },
  {
    id: 'ads_factor_stock',
    layer: 'ADS 应用层',
    tableName: 'ads_factor_stock_daily',
    upstream: 'dwd_stock_quote+dwd_moneyflow+dwd_sector_member',
    description: '个股因子：A1-A4（资金），B1-B4（技术），含原始值不含排名',
    rows: '11,593,773',
    updateMode: '增量（按trade_date）',
  },
  {
    id: 'ads_factor_sector',
    layer: 'ADS 应用层',
    tableName: 'ads_factor_sector_daily',
    upstream: 'dwd_moneyflow+dwd_stock_quote+dwd_sector_member+ads_factor_stock',
    description: '板块因子C1-C5，包含截面排名(ntile5)，C4/C5依赖B1',
    rows: '412,154',
    updateMode: '增量（按trade_date）',
  },
  {
    id: 'ads_candidate_pool',
    layer: 'ADS 应用层',
    tableName: 'ads_candidate_pool_daily',
    upstream: 'ads_factor_stock+ads_factor_sector+ads_market_env+dwd_stock_quote',
    description: '候选池，综合得分（A1*0.05+...+C5*0.05），通过基础过滤（流通市值/换手率/停牌）',
    rows: '10,010,720',
    updateMode: '增量（按trade_date）',
  },
  {
    id: 'ads_portfolio_target',
    layer: 'ADS 应用层',
    tableName: 'ads_portfolio_target_daily',
    upstream: 'ads_candidate_pool+ads_market_env',
    description: '目标持仓，Python状态机按行情环境选股（TREND8只/RANGE5只/RISK2只），等权',
    rows: '13,141',
    updateMode: '增量（按trade_date）',
  },
  {
    id: 'ads_signal_daily',
    layer: 'ADS 应用层',
    tableName: 'ads_signal_daily',
    upstream: 'ads_portfolio_target（前后对比）',
    description: 'BUY/SELL/HOLD信号，信号原因包括风险减仓/跌出池/评分下降/评分替换',
    rows: '14,309',
    updateMode: '增量（按trade_date）',
  },
];

/**
 * 层级颜色映射（ECharts category colors）
 */
export const LAYER_COLORS: Record<string, string> = {
  api: '#2196f3',      // 蓝
  ods: '#4caf50',      // 绿
  dim: '#ff9800',      // 橙
  dwd: '#ff9800',      // 橙
  ads: '#9c27b0',      // 紫
  factor: '#f44336',   // 红
};
