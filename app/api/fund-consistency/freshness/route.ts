import { NextResponse } from 'next/server';
import { query } from '@/lib/clickhouse';

export const dynamic = 'force-dynamic';

interface FreshnessRow {
  max_nav_date: string;
  max_ann_date: string | null;
  days_since_nav: number;
  rows: number;
  funds: number;
}

interface RecentRow {
  nav_date: string;
  rows: number;
  funds: number;
}

export async function GET() {
  try {
    const [summaryRows, recentRows] = await Promise.all([
      query<FreshnessRow>(`
        SELECT
          max(nav_date) AS max_nav_date,
          max(ann_date) AS max_ann_date,
          dateDiff('day', max(nav_date), today()) AS days_since_nav,
          count() AS rows,
          uniqExact(ts_code) AS funds
        FROM indicators.ods_tushare_fund_nav
      `),
      query<RecentRow>(`
        SELECT
          nav_date,
          count() AS rows,
          uniqExact(ts_code) AS funds
        FROM indicators.ods_tushare_fund_nav
        GROUP BY nav_date
        ORDER BY nav_date DESC
        LIMIT 8
      `),
    ]);

    return NextResponse.json({
      summary: summaryRows[0] ?? null,
      recent: recentRows,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
