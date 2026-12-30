import mysql, { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { AsyncLocalStorage } from 'node:async_hooks';

export type SqlParam = string | number | boolean | null | Date | Buffer;

const txStorage = new AsyncLocalStorage<PoolConnection>();

declare global {
  // eslint-disable-next-line no-var
  var __gdMysqlPool: Pool | undefined;
}

export function getPool(): Pool {
  if (!global.__gdMysqlPool) {
    global.__gdMysqlPool = mysql.createPool({
      host: process.env.DB_HOST || '127.0.0.1',
      port: Number(process.env.DB_PORT || 3306),
      database: process.env.DB_NAME || 'crm',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD ?? process.env.DB_PASS ?? '',
      charset: 'utf8mb4',
      waitForConnections: true,
      connectionLimit: 20,
      queueLimit: 0,
      enableKeepAlive: true,
      keepAliveInitialDelay: 10000,
      connectTimeout: 10000,
      dateStrings: true,
      decimalNumbers: true,
      timezone: '+05:30',
    });
  }
  return global.__gdMysqlPool;
}

function executor(): Pool | PoolConnection {
  return txStorage.getStore() ?? getPool();
}

function normalizeParams(params: unknown[] = []): SqlParam[] {
  return params.map((p) => {
    if (p === undefined) return null;
    if (typeof p === 'boolean') return p ? 1 : 0;
    return p as SqlParam;
  });
}

export async function query<T = RowDataPacket[]>(sql: string, params: unknown[] = []): Promise<T> {
  const [rows] = await executor().query(sql, normalizeParams(params));
  return rows as T;
}

export async function all<T = Record<string, any>>(sql: string, params: unknown[] = []): Promise<T[]> {
  const rows = await query<RowDataPacket[]>(sql, params);
  return rows as unknown as T[];
}

export async function row<T = Record<string, any>>(sql: string, params: unknown[] = []): Promise<T | null> {
  const rows = await all<T>(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

export async function val<T = any>(sql: string, params: unknown[] = []): Promise<T | null> {
  const r = await row<Record<string, any>>(sql, params);
  if (!r) return null;
  const firstKey = Object.keys(r)[0];
  return firstKey !== undefined ? (r[firstKey] as T) : null;
}

export async function col<T = any>(sql: string, params: unknown[] = []): Promise<T[]> {
  const rows = await all<Record<string, any>>(sql, params);
  return rows.map((r) => {
    const firstKey = Object.keys(r)[0];
    return r[firstKey] as T;
  });
}

export async function pairs<T = string | number>(sql: string, params: unknown[] = []): Promise<Record<string, T>> {
  const rows = await all<Record<string, any>>(sql, params);
  const out: Record<string, T> = {};
  for (const r of rows) {
    const keys = Object.keys(r);
    if (keys.length >= 2) {
      out[String(r[keys[0]])] = r[keys[1]] as T;
    }
  }
  return out;
}

export async function insert(table: string, data: Record<string, any>): Promise<number> {
  const keys = Object.keys(data).filter((k) => data[k] !== undefined);
  const cols = keys.map((k) => `\`${k}\``).join(', ');
  const placeholders = keys.map(() => '?').join(', ');
  const values = keys.map((k) => data[k]);
  const res = await query<ResultSetHeader>(`INSERT INTO \`${table}\` (${cols}) VALUES (${placeholders})`, values);
  return Number(res.insertId);
}

export async function update(
  table: string,
  data: Record<string, any>,
  where: string,
  params: unknown[] = []
): Promise<number> {
  const keys = Object.keys(data).filter((k) => data[k] !== undefined);
  if (keys.length === 0) return 0;
  const sets = keys.map((k) => `\`${k}\` = ?`).join(', ');
  const values = [...keys.map((k) => data[k]), ...params];
  const res = await query<ResultSetHeader>(`UPDATE \`${table}\` SET ${sets} WHERE ${where}`, values);
  return Number(res.affectedRows);
}

export async function exec(sql: string, params: unknown[] = []): Promise<ResultSetHeader> {
  return query<ResultSetHeader>(sql, params);
}

export async function withTx<T>(fn: () => Promise<T>): Promise<T> {
  if (txStorage.getStore()) {
    return fn();
  }
  const conn = await getPool().getConnection();
  try {
    await conn.beginTransaction();
    const result = await txStorage.run(conn, fn);
    await conn.commit();
    return result;
  } catch (err) {
    try {
      await conn.rollback();
    } catch {
      // ignore rollback error
    }
    throw err;
  } finally {
    conn.release();
  }
}

export function sqlIn(values: unknown[]): [string, unknown[]] {
  if (!values || values.length === 0) return ['(NULL)', []];
  return [`(${values.map(() => '?').join(',')})`, values];
}

export const DB = {
  getPool,
  query,
  all,
  row,
  val,
  col,
  pairs,
  insert,
  update,
  exec,
  tx: withTx,
  in: sqlIn,
};

export default DB;
