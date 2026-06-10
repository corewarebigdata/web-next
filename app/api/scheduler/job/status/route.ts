import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/clickhouse';

interface JobStatusRow {
  status: string;
  start_time: string | null;
  end_time: string | null;
  duration_sec: number | null;
  error_message: string | null;
}

/**
 * 查询单个任务的执行状态
 * GET /api/scheduler/job/status?run_id=<uuid>
 *
 * Response:
 * {
 *   run_id: string;
 *   status: 'SUBMITTED' | 'RUNNING' | 'SUCCESS' | 'FAILED' | 'SKIPPED';
 *   start_time?: string;
 *   end_time?: string;
 *   duration_sec?: number;
 *   error_message?: string;
 * }
 *
 * 说明：
 * - SUBMITTED: 任务已提交但还未在 ClickHouse 中写入记录（Python 进程刚启动）
 * - RUNNING: ClickHouse 中状态为 RUNNING（log_start 已执行）
 * - SUCCESS/FAILED: 任务已完成，log_success/log_failure 已执行
 */
export async function GET(req: NextRequest) {
  const run_id = req.nextUrl.searchParams.get('run_id');

  if (!run_id) {
    return NextResponse.json(
      { error: '缺少 run_id 参数' },
      { status: 400 }
    );
  }

  try {
    // 按 run_id 查询 ClickHouse 中的最新记录
    const rows = await query<JobStatusRow>(`
      SELECT
        status,
        start_time,
        end_time,
        duration_sec,
        error_message
      FROM indicators.etl_schedule_log
      WHERE run_id = '${run_id}'
      ORDER BY start_time DESC
      LIMIT 1
    `);

    if (rows.length === 0) {
      // 记录不存在：任务刚提交，Python 进程还没调用 log_start
      return NextResponse.json({
        run_id,
        status: 'SUBMITTED',
      });
    }

    const row = rows[0];
    return NextResponse.json({
      run_id,
      status: row.status,
      start_time: row.start_time,
      end_time: row.end_time,
      duration_sec: row.duration_sec,
      error_message: row.error_message,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error(`[scheduler/job/status] 查询失败: ${msg}`);
    return NextResponse.json(
      { error: msg },
      { status: 500 }
    );
  }
}
