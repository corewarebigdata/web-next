import { NextRequest, NextResponse } from 'next/server';
import { spawn } from 'child_process';

/**
 * 按层级执行 ETL 任务
 * POST /api/etl/layer
 * Body: { layer: 'ODS' | 'DIM' | 'DWD' | 'ADS' | 'FACTOR', date?: string }
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { layer, date } = body;

    if (!layer) {
      return NextResponse.json(
        { error: '缺少 layer 参数 (ODS/DIM/DWD/ADS/FACTOR)' },
        { status: 400 }
      );
    }

    const layerMap: Record<string, string> = {
      ODS: 'etl.ods.runner',
      DIM: 'etl.dim.runner',
      DWD: 'etl.dwd.runner',
      ADS: 'etl.ads.runner',
      FACTOR: 'factor.runner',
    };

    const module = layerMap[layer.toUpperCase()];
    if (!module) {
      return NextResponse.json(
        { error: `未知的层级: ${layer}` },
        { status: 400 }
      );
    }

    // 构建命令
    const args = ['-m', module];
    if (date) {
      args.push('--date', date.replace(/-/g, ''));
    } else {
      args.push('--all');
    }

    // 异步执行，不等待结果
    const proc = spawn('python', args, {
      cwd: 'g:/workspace/Tushare',
      detached: true,
      stdio: 'ignore',
    });
    proc.unref();

    return NextResponse.json({
      success: true,
      message: `${layer} 层 ETL 任务已提交执行`,
      layer,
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
