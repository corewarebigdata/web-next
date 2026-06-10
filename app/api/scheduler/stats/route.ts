import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/clickhouse';

interface TaskStat {
  task_name: string;
  layer: string;
  exec_count: number;
  success_count: number;
  failed_count: number;
  skipped_count: number;
  success_rate: number;
  avg_duration: number;
  last_exec_time: string | null;
  last_exec_status: string | null;
  last_failed_time: string | null;
}

interface LayerStat {
  layer: string;
  success_count: number;
  failed_count: number;
  skipped_count: number;
  total_count: number;
  avg_duration: number;
}

interface TriggeredByStat {
  triggered_by: string;
  count: number;
}

interface SchedulerStats {
  layer_stats: LayerStat[];
  task_stats: TaskStat[];
  triggered_by_stats: TriggeredByStat[];
  total_executions: number;
  total_success: number;
  total_failed: number;
  success_rate: number;
}

/**
 * 获取 ETL 调度统计数据
 * GET /api/scheduler/stats?days=7
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const days = parseInt(searchParams.get('days') || '7');

  const dateFilter = `AND start_time >= now() - interval '${days}' day`;

  try {
    // 1. 按层统计
    const layerStatsRows = await query<LayerStat>(`
      SELECT
        layer,
        countIf(status = 'SUCCESS') as success_count,
        countIf(status = 'FAILED') as failed_count,
        countIf(status = 'SKIPPED') as skipped_count,
        count() as total_count,
        round(avg(duration_sec), 2) as avg_duration
      FROM indicators.etl_schedule_log
      WHERE 1=1 ${dateFilter}
      GROUP BY layer
      ORDER BY layer
    `);

    // 2. 按任务统计（包含最后执行时间和最近失败时间）
    const taskStatsRows = await query<any>(`
      SELECT
        task_name,
        layer,
        count() as exec_count,
        countIf(status = 'SUCCESS') as success_count,
        countIf(status = 'FAILED') as failed_count,
        countIf(status = 'SKIPPED') as skipped_count,
        round(avg(duration_sec), 2) as avg_duration,
        max(start_time) as last_exec_time,
        argMax(status, start_time) as last_exec_status,
        max(if(status = 'FAILED', start_time, NULL)) as last_failed_time
      FROM indicators.etl_schedule_log
      WHERE 1=1
      GROUP BY task_name, layer
      ORDER BY max(start_time) DESC
      LIMIT 50
    `);

    // 3. 按触发方式统计
    const triggeredByStatsRows = await query<TriggeredByStat>(`
      SELECT
        triggered_by,
        count() as count
      FROM indicators.etl_schedule_log
      WHERE 1=1 ${dateFilter}
      GROUP BY triggered_by
      ORDER BY count DESC
    `);

    // 4. 计算总体统计
    const totalStatsRow = await query<any>(`
      SELECT
        count() as total_count,
        countIf(status = 'SUCCESS') as success_count,
        countIf(status = 'FAILED') as failed_count
      FROM indicators.etl_schedule_log
      WHERE 1=1 ${dateFilter}
    `);

    const totalRow = totalStatsRow[0];
    const totalExecutions = totalRow.total_count || 0;
    const totalSuccess = totalRow.success_count || 0;
    const totalFailed = totalRow.failed_count || 0;
    const successRate = totalExecutions > 0
      ? Math.round((totalSuccess / totalExecutions) * 100 * 10) / 10
      : 0;

    // 添加成功率到任务统计
    const taskStatsWithRate = taskStatsRows.map((task: any) => ({
      ...task,
      success_rate: task.exec_count > 0
        ? Math.round((task.success_count / task.exec_count) * 100 * 10) / 10
        : 0,
    }));

    const result: SchedulerStats = {
      layer_stats: layerStatsRows,
      task_stats: taskStatsWithRate,
      triggered_by_stats: triggeredByStatsRows,
      total_executions: totalExecutions,
      total_success: totalSuccess,
      total_failed: totalFailed,
      success_rate: successRate,
    };

    return NextResponse.json(result);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
