import { createClient } from '@clickhouse/client';

/** ClickHouse 客户端单例 (服务端 only) */
const globalForCH = globalThis as unknown as { chClient: ReturnType<typeof createClient> };

export const ch =
  globalForCH.chClient ??
  createClient({
    url: process.env.CLICKHOUSE_HOST || 'http://192.168.1.58:8123',
    username: process.env.CLICKHOUSE_USER || 'admin',
    password: process.env.CLICKHOUSE_PASSWORD || '123456',
    database: process.env.CLICKHOUSE_DATABASE || 'indicators',
    request_timeout: 60_000,
    clickhouse_settings: {
      connect_timeout: 15,
      send_timeout: 120,
      receive_timeout: 120,
    },
  });

if (process.env.NODE_ENV !== 'production') globalForCH.chClient = ch;

/** 执行查询，返回 JSON 数组 */
export async function query<T = Record<string, unknown>>(sql: string): Promise<T[]> {
  const result = await ch.query({ query: sql, format: 'JSONEachRow' });
  return result.json<T>();
}
