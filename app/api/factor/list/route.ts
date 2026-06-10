import { NextResponse } from 'next/server';
import { query } from '@/lib/clickhouse';

interface FactorTableInfo {
  id: string;
  name: string;
  desc: string;
  latest_date: string;
  row_count: number;
  status: 'ok' | 'warning' | 'error';
}

const FACTOR_TABLES = [
  { id: 'factor_raw', name: 'ads_factor_raw_daily', desc: '基础因子（价量/技术指标）' },
  { id: 'factor_stock', name: 'ads_factor_stock_daily', desc: '个股因子（A1-A4, B1-B4）' },
  { id: 'factor_sector', name: 'ads_factor_sector_daily', desc: '板块因子（C1-C5）' },
  { id: 'market_feature', name: 'ads_market_env_feature_daily', desc: '市场环境特征（F01-F14）' },
  { id: 'market_env', name: 'ads_market_env', desc: '市场状态机（TREND/RANGE/RISK）' },
  { id: 'candidate_pool', name: 'ads_candidate_pool_daily', desc: '选股候选池' },
  { id: 'signal', name: 'ads_signal_daily', desc: '交易信号' },
];

export async function GET() {
  try {
    const tables: FactorTableInfo[] = [];

    for (const table of FACTOR_TABLES) {
      try {
        const result = await query<{ max_date: string; cnt: number }>(`
          SELECT 
            ifNull(max(trade_date), 'N/A') as max_date,
            count() as cnt
          FROM indicators.${table.name}
        `);

        if (result && result.length > 0) {
          const row = result[0];
          const today = new Date().toISOString().split('T')[0];
          const latestDate = row.max_date;
          
          let status: 'ok' | 'warning' | 'error' = 'ok';
          if (latestDate === 'N/A') {
            status = 'error';
          } else if (latestDate < today) {
            const diff = Math.floor((new Date(today).getTime() - new Date(latestDate).getTime()) / (1000 * 60 * 60 * 24));
            status = diff > 3 ? 'warning' : 'ok';
          }

          tables.push({
            id: table.id,
            name: table.name,
            desc: table.desc,
            latest_date: latestDate,
            row_count: Number(row.cnt) || 0,
            status,
          });
        } else {
          tables.push({
            id: table.id,
            name: table.name,
            desc: table.desc,
            latest_date: 'N/A',
            row_count: 0,
            status: 'error',
          });
        }
      } catch (e) {
        tables.push({
          id: table.id,
          name: table.name,
          desc: table.desc,
          latest_date: 'N/A',
          row_count: 0,
          status: 'error',
        });
      }
    }

    return NextResponse.json({ tables });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
