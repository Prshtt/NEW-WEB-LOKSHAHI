import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool, type PoolConfig } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export function isPgConfigured(): boolean {
  return Boolean(
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    (process.env.SQL_HOST && process.env.SQL_USER)
  );
}

export const createPool = () => {
  if (!global._postgresPool) {
    const connStr = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    let config: PoolConfig;

    if (connStr) {
      const isLocal = connStr.includes('localhost') || connStr.includes('127.0.0.1') || connStr.includes('sslmode=disable');
      let cleanConnStr = connStr;
      if (!isLocal) {
        cleanConnStr = connStr.replace(/[?&]sslmode=[^&]+/g, '');
      }
      config = {
        connectionString: cleanConnStr,
        max: 10,
        connectionTimeoutMillis: 15000,
        ...(isLocal ? {} : { ssl: { rejectUnauthorized: false, checkServerIdentity: () => undefined } }),
      };
    } else {
      const host = process.env.SQL_HOST;
      const isTcpRemote =
        !!host &&
        !host.startsWith('/') &&
        host !== 'localhost' &&
        host !== '127.0.0.1' &&
        process.env.SQL_SSL !== 'false';

      config = {
        host,
        port: process.env.SQL_PORT ? parseInt(process.env.SQL_PORT, 10) : 5432,
        user: process.env.SQL_USER,
        password: process.env.SQL_PASSWORD,
        database: process.env.SQL_DB_NAME,
        max: 10,
        connectionTimeoutMillis: 15000,
        ...(isTcpRemote ? { ssl: { rejectUnauthorized: false, checkServerIdentity: () => undefined } } : {}),
      };
    }

    global._postgresPool = new Pool(config);

    global._postgresPool.on('error', (err: any) => {
      if (err?.message?.includes('Connection terminated unexpectedly') || err?.code === 'ECONNRESET') {
        console.warn('Notice: Idle SQL connection closed by database server (will auto-reconnect on next query).');
      } else {
        console.error('Unexpected error on idle SQL pool client:', err);
      }
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });
