import { NextRequest, NextResponse } from 'next/server';
import { spawn } from 'child_process';
import { randomUUID } from 'crypto';
import { ch, query } from '@/lib/clickhouse';

const ODS_TASKS = 'daily,adjFactor,dailyBasic,stkLimit,moneyflow,indexDaily,fundNav';
const NAS_HOST = process.env.TUSHARE_NAS_HOST || '192.168.1.58';
const NAS_PORT = Number(process.env.TUSHARE_NAS_PORT || 10000);
const NAS_USER = process.env.TUSHARE_NAS_USER || '13823367697';
const NAS_PASSWORD = process.env.TUSHARE_NAS_PASSWORD || process.env.NAS_PASSWORD || '';
const NAS_TUSHARE_ROOT =
  process.env.TUSHARE_NAS_ROOT || '/data_s001/data/udata/real/13823367697/workspace/tushare_etl';

const CLEANUP_TABLES = [
  { table: 'indicators.ods_tushare_daily', dateColumn: 'trade_date' },
  { table: 'indicators.ods_tushare_adj_factor', dateColumn: 'trade_date' },
  { table: 'indicators.ods_tushare_daily_basic', dateColumn: 'trade_date' },
  { table: 'indicators.ods_tushare_stk_limit', dateColumn: 'trade_date' },
  { table: 'indicators.ods_tushare_moneyflow', dateColumn: 'trade_date' },
  { table: 'indicators.ods_tushare_index_daily', dateColumn: 'trade_date' },
  { table: 'indicators.ods_tushare_fund_nav', dateColumn: 'nav_date' },
  { table: 'indicators.dwd_stock_quote_daily', dateColumn: 'trade_date' },
  { table: 'indicators.dwd_moneyflow_daily', dateColumn: 'trade_date' },
  { table: 'indicators.dwd_northbound_flow_daily', dateColumn: 'trade_date' },
  { table: 'indicators.ads_factor_raw_daily', dateColumn: 'trade_date' },
  { table: 'indicators.ads_factor_stock_daily', dateColumn: 'trade_date' },
  { table: 'indicators.ads_factor_sector_daily', dateColumn: 'trade_date' },
  { table: 'indicators.ads_market_env', dateColumn: 'trade_date' },
  { table: 'indicators.ads_market_env_feature_daily', dateColumn: 'trade_date' },
  { table: 'indicators.ads_candidate_pool_daily', dateColumn: 'trade_date' },
  { table: 'indicators.ads_signal_daily', dateColumn: 'trade_date' },
  { table: 'indicators.ads_stock_dashboard_daily', dateColumn: 'trade_date' },
  { table: 'indicators.ads_portfolio_target_daily', dateColumn: 'trade_date' },
] as const;

const REQUIRED_RESULT_TABLES = [
  { name: 'daily', table: 'indicators.ods_tushare_daily', dateColumn: 'trade_date' },
  { name: 'adjFactor', table: 'indicators.ods_tushare_adj_factor', dateColumn: 'trade_date' },
  { name: 'dailyBasic', table: 'indicators.ods_tushare_daily_basic', dateColumn: 'trade_date' },
  { name: 'dwd_stock_quote_daily', table: 'indicators.dwd_stock_quote_daily', dateColumn: 'trade_date' },
  { name: 'ads_factor_raw_daily', table: 'indicators.ads_factor_raw_daily', dateColumn: 'trade_date' },
  { name: 'ads_factor_stock_daily', table: 'indicators.ads_factor_stock_daily', dateColumn: 'trade_date' },
  { name: 'ads_stock_dashboard_daily', table: 'indicators.ads_stock_dashboard_daily', dateColumn: 'trade_date' },
] as const;

function normalizeDate(value: unknown): { iso: string; compact: string } {
  const compact = String(value || '20260603').replace(/-/g, '');
  if (!/^\d{8}$/.test(compact)) throw new Error('date must be YYYYMMDD');
  return { compact, iso: `${compact.slice(0, 4)}-${compact.slice(4, 6)}-${compact.slice(6, 8)}` };
}

function runNasCommand(command: string): Promise<string> {
  if (!NAS_PASSWORD) {
    return Promise.reject(new Error('Missing TUSHARE_NAS_PASSWORD or NAS_PASSWORD'));
  }

  const script = String.raw`
import os, shlex, sys, paramiko

host = os.environ["TUSHARE_NAS_HOST"]
port = int(os.environ["TUSHARE_NAS_PORT"])
user = os.environ["TUSHARE_NAS_USER"]
password = os.environ["TUSHARE_NAS_PASSWORD"]
workdir = os.environ["TUSHARE_NAS_ROOT"]
remote_command = os.environ["TUSHARE_NAS_COMMAND"]

remote = f"""
set -o pipefail
cd {shlex.quote(workdir)}
printf 'WHOAMI='; whoami
printf 'PWD='; pwd
{remote_command}
"""

cmd = "echo " + shlex.quote(password) + " | sudo -S -p '' bash -lc " + shlex.quote(remote)

client = paramiko.SSHClient()
client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
client.connect(hostname=host, port=port, username=user, password=password, timeout=20, auth_timeout=20, banner_timeout=20)
try:
    stdin, stdout, stderr = client.exec_command(cmd, get_pty=True, timeout=1800)
    out = stdout.read().decode("utf-8", "replace")
    err = stderr.read().decode("utf-8", "replace")
    code = stdout.channel.recv_exit_status()
finally:
    client.close()

sys.stdout.write(out)
if err:
    sys.stderr.write(err)
sys.exit(code)
`;

  return new Promise((resolve, reject) => {
    let stdout = '';
    let stderr = '';
    const proc = spawn('python', ['-c', script], {
      env: {
        ...process.env,
        TUSHARE_NAS_HOST: NAS_HOST,
        TUSHARE_NAS_PORT: String(NAS_PORT),
        TUSHARE_NAS_USER: NAS_USER,
        TUSHARE_NAS_PASSWORD: NAS_PASSWORD,
        TUSHARE_NAS_ROOT: NAS_TUSHARE_ROOT,
        TUSHARE_NAS_COMMAND: command,
      },
      windowsHide: true,
    });

    proc.stdout.on('data', (chunk) => {
      stdout += chunk.toString('utf8');
    });
    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString('utf8');
    });
    proc.on('error', reject);
    proc.on('close', (code) => {
      const output = [stdout, stderr].filter(Boolean).join('\n').trim();
      if (code === 0) resolve(output);
      else reject(new Error(`NAS command exited with code ${code}: ${output.slice(-1800)}`));
    });
  });
}

async function cleanupDate(isoDate: string) {
  for (const spec of CLEANUP_TABLES) {
    await ch.command({
      query: `ALTER TABLE ${spec.table} DELETE WHERE ${spec.dateColumn} = toDate('${isoDate}') SETTINGS mutations_sync = 1`,
    });
  }
}

async function markRun(runId: string, status: 'SUCCESS' | 'FAILED', message?: string) {
  const errorValue = message ? `'${message.replace(/'/g, "''").slice(0, 1800)}'` : 'NULL';
  await ch.command({
    query: `
      ALTER TABLE indicators.etl_schedule_log
      UPDATE status = '${status}', end_time = now64(3), duration_sec = dateDiff('second', start_time, now64(3)), error_message = ${errorValue}
      WHERE run_id = '${runId}'
      SETTINGS mutations_sync = 0
    `,
  });
}

async function assertNasRunSucceeded(runId: string, isoDate: string) {
  const failures = await query<{ layer: string; task_name: string; error_message: string | null }>(`
    SELECT layer, task_name, error_message
    FROM indicators.etl_schedule_log
    WHERE trade_date = toDate('${isoDate}')
      AND status = 'FAILED'
      AND start_time >= (
        SELECT start_time
        FROM indicators.etl_schedule_log
        WHERE run_id = '${runId}'
        LIMIT 1
      )
    ORDER BY start_time DESC
    LIMIT 5
  `);

  if (failures.length > 0) {
    const detail = failures
      .map((row) => `${row.layer}/${row.task_name}${row.error_message ? `: ${row.error_message}` : ''}`)
      .join('; ');
    throw new Error(`NAS ETL child task failed: ${detail}`);
  }

  const emptyTables: string[] = [];
  for (const spec of REQUIRED_RESULT_TABLES) {
    const rows = await query<{ cnt: string }>(`
      SELECT count() AS cnt
      FROM ${spec.table}
      WHERE ${spec.dateColumn} = toDate('${isoDate}')
    `);
    if (Number(rows[0]?.cnt ?? 0) === 0) emptyTables.push(spec.name);
  }

  if (emptyTables.length > 0) {
    throw new Error(`NAS ETL produced no rows for required tables: ${emptyTables.join(', ')}`);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { compact, iso } = normalizeDate(body.date);
    const cleanupBeforeRun = Boolean(body.cleanupBeforeRun);
    const runId = randomUUID();
    const taskName = `manual_rerun_${compact}`;
    const parameters = JSON.stringify({ date: compact, cleanupBeforeRun }).replace(/'/g, "''");

    await ch.command({
      query: `
        INSERT INTO indicators.etl_schedule_log
          (run_id, task_name, layer, domain, status, start_time, parameters, triggered_by, trade_date)
        VALUES
          ('${runId}', '${taskName}', 'PIPELINE', 'manual', 'RUNNING', now64(3), '${parameters}', 'web', toDate('${iso}'))
      `,
    });

    void (async () => {
      try {
        if (cleanupBeforeRun) await cleanupDate(iso);
        await runNasCommand(`/usr/bin/python3 -m etl.ods.runner --task ${ODS_TASKS} --date ${compact}`);
        await runNasCommand(`/usr/bin/python3 -m scheduler.orchestrator --run-pipeline --date ${compact}`);
        await assertNasRunSucceeded(runId, iso);
        await markRun(runId, 'SUCCESS');
      } catch (error) {
        await markRun(runId, 'FAILED', error instanceof Error ? error.message : String(error));
      }
    })();

    return NextResponse.json({
      success: true,
      run_id: runId,
      date: compact,
      cleanupBeforeRun,
      message: cleanupBeforeRun
        ? `Submitted one-click ETL for ${compact}`
        : `Submitted manual rerun for ${compact}`,
    });
  } catch (error) {
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : String(error) }, { status: 400 });
  }
}
