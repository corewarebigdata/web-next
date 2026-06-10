import { NextRequest, NextResponse } from 'next/server';
import { exec } from 'child_process';
import { promisify } from 'util';
import path from 'path';
import fs from 'fs';

const execAsync = promisify(exec);

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { skill_name, trade_date } = body;
  if (!skill_name || !trade_date) {
    return NextResponse.json({ error: 'skill_name and trade_date required' }, { status: 400 });
  }

  const dateStr = trade_date.replace(/-/g, '');
  const projectRoot = path.resolve(process.cwd(), '..');
  const scriptPath = path.join(projectRoot, 'skills', skill_name, 'workflow', 'run_incremental.py');

  if (!fs.existsSync(scriptPath)) {
    return NextResponse.json({ error: `脚本不存在: ${scriptPath}` }, { status: 404 });
  }

  try {
    const { stdout, stderr } = await execAsync(
      `python "${scriptPath}" --trade_date ${dateStr}`,
      { timeout: 300_000, cwd: projectRoot }
    );
    return NextResponse.json({
      success: true,
      message: `导入完成`,
      stdout: stdout.slice(-2000),
      stderr: stderr.slice(-500),
    });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
