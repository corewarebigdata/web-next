import { NextRequest, NextResponse } from 'next/server';
import { spawn } from 'child_process';
import { randomUUID } from 'crypto';
import path from 'path';

/**
 * 手动执行任务接口
 * POST /api/scheduler/job/execute
 *
 * Request body:
 * {
 *   job_id: string;      // 任务 ID (e.g., "ods_daily_core")
 *   date?: string;       // 日期 YYYYMMDD (可选，默认今天)
 * }
 *
 * Response:
 * {
 *   success: boolean;
 *   run_id: string;      // 执行 ID（真实 UUID）
 *   task_name: string;   // 任务名（job_id）
 *   submitted_at: string; // 提交时间（ISO）
 *   message: string;
 * }
 */

// 验证 job_id 是否有效（无需重复 JOB_MAP 逻辑，在 job_runner.py 中维护）
const VALID_JOB_IDS = new Set([
  'ods_trade_cal',
  'ods_daily_core',
  'ods_daily_announce',
  'ods_weekly',
  'ods_monthly',
  'ods_monthly_index_weight',
  'ods_yearly',
  'macro_refresh',
]);

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { job_id, date } = body as { job_id: string; date?: string };

  if (!job_id) {
    return NextResponse.json(
      { success: false, message: 'job_id 是必需的' },
      { status: 400 }
    );
  }

  if (job_id === 'sentinel') {
    return NextResponse.json(
      { success: false, message: '健康检查任务不支持手动执行' },
      { status: 400 }
    );
  }

  if (!VALID_JOB_IDS.has(job_id)) {
    return NextResponse.json(
      { success: false, message: `未知任务: ${job_id}` },
      { status: 400 }
    );
  }

  // 生成真实 UUID（替代 Math.random()）
  const run_id = randomUUID();
  const submitted_at = new Date().toISOString();
  const rootPath = path.resolve(process.cwd(), '..');

  try {
    // 调用 job_runner.py，传入 run_id 供其记录日志
    const cmd = [
      'python', '-m', 'scheduler.job_runner',
      '--job-id', job_id,
      '--run-id', run_id,
      ...(date ? ['--date', date] : []),
    ];

    // 后台启动子进程（不等待完成）
    const proc = spawn(cmd[0], cmd.slice(1), {
      cwd: rootPath,
      detached: true,
      stdio: 'ignore',
    });

    // 分离进程，使其不会阻塞 Node.js
    proc.unref();

    return NextResponse.json({
      success: true,
      run_id,           // 真实 UUID，用于后续轮询查询状态
      task_name: job_id,
      submitted_at,
      message: `任务已提交: ${job_id}${date ? ` (日期: ${date})` : ''} [${run_id}]`,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      { success: false, message: msg },
      { status: 500 }
    );
  }
}
