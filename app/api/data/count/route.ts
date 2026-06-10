import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/clickhouse';
import { ODS_TABLES } from '@/lib/constants';

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const table_key = p.get('table');
  const trade_date = p.get('date');
  if (!table_key || !trade_date) {
    return NextResponse.json({ error: 'table and date required' }, { status: 400 });
  }
  const tableName = ODS_TABLES[table_key];
  if (!tableName) return NextResponse.json({ error: 'invalid table' }, { status: 400 });

  const dateStr = trade_date.replace(/-/g, '').replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3');
  const rows = await query<{ cnt: string }>(
    `SELECT count(*) AS cnt FROM ${tableName} WHERE trade_date = '${dateStr}'`
  );
  return NextResponse.json({ count: Number(rows[0]?.cnt ?? 0) });
}
