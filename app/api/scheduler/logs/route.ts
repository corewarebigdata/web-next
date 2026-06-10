import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/clickhouse';

interface ScheduleLogRow {
  run_id: string;
  task_name: string;
  layer: string;
  domain: string;
  status: string;
  start_time: string;
  end_time: string | null;
  duration_sec: number | null;
  row_count: number | null;
  error_message: string | null;
  triggered_by: string;
  trade_date: string | null;
}

/**
 * 查询 ETL 调度执行日志
 * GET /api/scheduler/logs?limit=50&date=2026-03-28&status=SUCCESS
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const limit = Math.min(parseInt(searchParams.get('limit') || '50'), 1000);
  const date = searchParams.get('date'); // YYYY-MM-DD
  const status = searchParams.get('status'); // SUCCESS/FAILED/RUNNING
  const layer = searchParams.get('layer'); // ODS/DIM/DWD/ADS

  let whereClause = 'WHERE 1=1';

  if (date) {
    whereClause += ` AND toDate(start_time) = '${date}'`;
  }

  if (status) {
    whereClause += ` AND status = '${status}'`;
  }

  if (layer) {
    whereClause += ` AND layer = '${layer}'`;
  }

  const sql = `
    SELECT
      run_id,
      task_name,
      layer,
      domain,
      status,
      start_time,
      end_time,
      duration_sec,
      row_count,
      error_message,
      triggered_by,
      trade_date
    FROM indicators.etl_schedule_log
    ${whereClause}
    ORDER BY start_time DESC
    LIMIT ${limit}
  `;

  try {
    const rows = await query<ScheduleLogRow>(sql);
    return NextResponse.json(rows);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
