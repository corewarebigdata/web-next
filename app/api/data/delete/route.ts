import { NextRequest, NextResponse } from 'next/server';
import { query, ch } from '@/lib/clickhouse';
import { ODS_TABLES } from '@/lib/constants';

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { table, start_date, end_date } = body;
  if (!table || !start_date) {
    return NextResponse.json({ error: 'table and start_date required' }, { status: 400 });
  }
  const tableName = ODS_TABLES[table];
  if (!tableName) return NextResponse.json({ error: 'invalid table' }, { status: 400 });

  const startStr = start_date.replace(/-/g, '').replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3');
  const endStr = end_date
    ? end_date.replace(/-/g, '').replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3')
    : startStr;

  try {
    const before = await query<{ cnt: string }>(
      `SELECT count(*) AS cnt FROM ${tableName} WHERE trade_date >= '${startStr}' AND trade_date <= '${endStr}'`
    );
    const beforeCnt = Number(before[0]?.cnt ?? 0);

    await ch.command({
      query: `ALTER TABLE ${tableName} DELETE WHERE trade_date >= '${startStr}' AND trade_date <= '${endStr}'`,
    });

    return NextResponse.json({ success: true, deleted: beforeCnt, message: `删除 ${beforeCnt} 条记录` });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
