import { NextRequest, NextResponse } from 'next/server';
import { spawn } from 'child_process';

/**
 * 触发因子计算任务
 * POST /api/factor/calculate
 * Body: { task: string, date: string }
 * 
 * 支持的任务:
 *   - factor_raw: 基础因子 (ads_factor_raw_daily)
 *   - factor_stock: 个股因子 (ads_factor_stock_daily)
 *   - market_env: 市场环境 (ads_market_env_feature_daily + ads_market_env)
 * 
 * 注意: market_env 任务会执行全量重建，耗时较长
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    let { task, date } = body;

    if (!task) {
      return NextResponse.json(
        { error: '缺少 task 参数' },
        { status: 400 }
      );
    }

    // 验证任务名称
    const validTasks = ['factor_raw', 'factor_stock', 'factor_sector', 'market_env'];
    if (!validTasks.includes(task)) {
      return NextResponse.json(
        { error: `未知的 task: ${task}，可用: ${validTasks.join(', ')}` },
        { status: 400 }
      );
    }

    // 格式化日期
    let formattedDate = '';
    if (date) {
      formattedDate = date.replace(/-/g, '');
    }

    // 构建命令
    let args: string[];
    let cmd: string;

    if (task === 'market_env') {
      // market_env 需要直接调用 calc_market_env.py
      cmd = 'python';
      args = ['G:/workspace/Tushare/factor/calc_market_env.py'];
    } else {
      // 其他因子通过 factor.runner 调用
      cmd = 'python';
      args = ['-m', 'factor.runner', '--task', task];
      if (formattedDate) {
        args.push('--date', formattedDate);
      }
    }

    // 异步执行，不等待结果
    const proc = spawn(cmd, args, {
      cwd: 'G:/workspace/Tushare',
      detached: true,
      stdio: 'ignore',
    });
    proc.unref();

    return NextResponse.json({
      success: true,
      message: `因子计算任务已提交: ${task}`,
      task,
      date: date || '全量',
      pid: proc.pid,
    });
  } catch (e) {
    return NextResponse.json(
      { error: String(e) },
      { status: 500 }
    );
  }
}
