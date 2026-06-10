import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

function getConfigPath() {
  return path.resolve(process.cwd(), '..', 'web', 'scheduler_config.json');
}

export async function GET() {
  const configPath = getConfigPath();
  if (!fs.existsSync(configPath)) {
    return NextResponse.json({ error: '配置文件不存在' }, { status: 404 });
  }
  const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
  return NextResponse.json(config);
}

export async function PUT(req: NextRequest) {
  const body = await req.json();
  const configPath = getConfigPath();
  try {
    fs.writeFileSync(configPath, JSON.stringify(body, null, 2), 'utf-8');
    return NextResponse.json({ success: true });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
