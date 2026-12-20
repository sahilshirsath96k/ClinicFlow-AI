import { readFileSync } from 'node:fs';
import { Pool } from 'pg';
import { runMigrations } from '../../db/migrations.js';
import { PostgresRepository } from './postgresRepository.js';
import type { ClinicRepository } from './types.js';

let cachedRepo: ClinicRepository | null = null;
let cachedPool: Pool | null = null;
let initError: string | null = null;
let initWarning: string | null = null;

export async function initializeRepository(): Promise<{
  repo: ClinicRepository | null;
  error: string | null;
}> {
  if (cachedRepo) {
    return { repo: cachedRepo, error: null };
  }
  if (initError) {
    return { repo: null, error: initError };
  }

  const databaseUrl = process.env.DATABASE_URL?.trim();

  if (databaseUrl) {
    try {
      const sslEnabled = process.env.DB_SSL === 'true';
      const caPath = process.env.DB_SSL_CA?.trim();
      const ssl = sslEnabled
        ? {
            rejectUnauthorized: true,
            ...(caPath ? { ca: readFileSync(caPath, 'utf8') } : {}),
          }
        : undefined;
      const pool = new Pool({
        connectionString: databaseUrl,
        ssl,
        max: Number(process.env.DB_POOL_MAX) || 5,
      });
      await pool.query('SELECT 1');
      await runMigrations(pool);
      cachedPool = pool;
      cachedRepo = new PostgresRepository(pool);
      initWarning = null;
      return { repo: cachedRepo, error: null };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      initError = `PostgreSQL connection failed: ${msg}`;
      return { repo: null, error: initError };
    }
  }

  initError = 'DATABASE_CONFIGURATION_ERROR: DATABASE_URL is not configured. PostgreSQL is required.';
  return { repo: null, error: initError };
}

export function getRepositorySync(): ClinicRepository {
  if (!cachedRepo) {
    throw new Error(initError || 'Repository not initialized');
  }
  return cachedRepo;
}

export function getInitError(): string | null {
  return initError;
}

export function getInitWarning(): string | null {
  return initWarning;
}

export function setRepositoryForTesting(repo: ClinicRepository): void {
  cachedRepo = repo;
  initError = null;
  initWarning = null;
}

export async function closeRepository(): Promise<void> {
  if (cachedPool) {
    await cachedPool.end();
    cachedPool = null;
  }
  cachedRepo = null;
  initError = null;
}
