import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/clickhouse';

interface DurationSeries {
  exec_date: string;
  duration_sec: number;
  status: string;
}

interface Summary {
  min_sec: number;
  avg_sec: number;
  p90_sec: number;
  max_sec: number;
  success_count: number;
  failed_count: number;
}

interface RecentFailure {
  start_time: string;
  duration_sec: number | null;
  trade_date: string | null;
  error_message: string | null;
}

interface LastExecution {
  last_exec_time: string | null;
  last_exec_status: string | null;
  last_failed_time: string | null;
}

interface TaskDetailResponse {
  duration_series: DurationSeries[];
  summary: Summary;
  recent_failures: RecentFailure[];
  last_execution: LastExecution;
}

/**
 * 获取任务执行详情（耗时分布 + 失败原因）
 * GET /api/scheduler/task-detail?task_name=income&days=30
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const taskName = searchParams.get('task_name');
  const days = parseInt(searchParams.get('days') || '30');

  if (!taskName) {
    return NextResponse.json({ error: '缺少 task_name 参数' }, { status: 400 });
  }

  const dateFilter = `AND start_time >= now() - interval '${days}' day`;

  try {
    // 并发执行 4 条查询
    const [durationSeriesRows, summaryRows, recentFailuresRows, lastExecRows] = await Promise.all([
      // SQL 1: 耗时分布
      query<DurationSeries>(`
        SELECT
          toDate(start_time) as exec_date,
          duration_sec,
          status
        FROM indicators.etl_schedule_log
        WHERE task_name = '${taskName}'
          ${dateFilter}
          AND status IN ('SUCCESS', 'FAILED')
        ORDER BY start_time ASC
        LIMIT 200
      `),

      // SQL 2: 统计摘要
      query<Summary>(`
        SELECT
          round(min(duration_sec), 2) as min_sec,
          round(avg(duration_sec), 2) as avg_sec,
          round(quantile(0.9)(duration_sec), 2) as p90_sec,
          round(max(duration_sec), 2) as max_sec,
          countIf(status = 'SUCCESS') as success_count,
          countIf(status = 'FAILED') as failed_count
        FROM indicators.etl_schedule_log
        WHERE task_name = '${taskName}'
          ${dateFilter}
          AND duration_sec IS NOT NULL
      `),

      // SQL 3: 近期失败记录
      query<RecentFailure>(`
        SELECT
          start_time,
          duration_sec,
          trade_date,
          error_message
        FROM indicators.etl_schedule_log
        WHERE task_name = '${taskName}'
          AND status = 'FAILED'
        ORDER BY start_time DESC
        LIMIT 10
      `),

      // SQL 4: 最后执行时间和最近失败时间
      query<LastExecution>(`
        SELECT
          max(start_time) as last_exec_time,
          argMax(status, start_time) as last_exec_status,
          max(if(status = 'FAILED', start_time, NULL)) as last_failed_time
        FROM indicators.etl_schedule_log
        WHERE task_name = '${taskName}'
      `),
    ]);

    const result: TaskDetailResponse = {
      duration_series: durationSeriesRows,
      summary: summaryRows[0] || {
        min_sec: 0,
        avg_sec: 0,
        p90_sec: 0,
        max_sec: 0,
        success_count: 0,
        failed_count: 0,
      },
      recent_failures: recentFailuresRows,
      last_execution: lastExecRows[0] || {
        last_exec_time: null,
        last_exec_status: null,
        last_failed_time: null,
      },
    };

    return NextResponse.json(result);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
