/**
 * Validates raw environment variables before the app boots.
 * Throws a descriptive error if any variable is missing or malformed.
 * Keep this dependency-free (no schema library) to avoid extra deps.
 */
const VALID_NODE_ENVS = ['development', 'test', 'production'];
const VALID_LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'];

export function validateEnv(config: Record<string, unknown>): Record<string, unknown> {
  const errors: string[] = [];

  const nodeEnv = String(config.NODE_ENV ?? 'development');
  if (!VALID_NODE_ENVS.includes(nodeEnv)) {
    errors.push(`NODE_ENV must be one of: ${VALID_NODE_ENVS.join(', ')} (got "${nodeEnv}")`);
  }

  const port = Number(config.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    errors.push(`PORT must be an integer between 1 and 65535 (got "${String(config.PORT)}")`);
  }

  const apiPrefix = String(config.API_PREFIX ?? 'api/v1');
  if (apiPrefix.length === 0 || apiPrefix.startsWith('/')) {
    errors.push('API_PREFIX must be a non-empty string without a leading slash');
  }

  const corsEnabled = String(config.CORS_ENABLED ?? 'true').toLowerCase();
  if (corsEnabled !== 'true' && corsEnabled !== 'false') {
    errors.push(`CORS_ENABLED must be "true" or "false" (got "${corsEnabled}")`);
  }

  const swaggerEnabled = String(
    config.SWAGGER_ENABLED ??
      (nodeEnv === 'production' ? 'false' : 'true'),
  ).toLowerCase();

  if (swaggerEnabled !== 'true' && swaggerEnabled !== 'false') {
    errors.push(
      `SWAGGER_ENABLED must be "true" or "false" (got "${swaggerEnabled}")`,
    );
  }

  const rawCorsOrigins = String(
    config.CORS_ORIGIN ?? 'http://localhost:5173',
  );
  const corsOrigins = rawCorsOrigins
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  if (corsOrigins.includes('*')) {
    errors.push('CORS_ORIGIN must use explicit origins; wildcard origins are not allowed');
  }
  for (const origin of corsOrigins) {
    try {
      const parsed = new URL(origin);
      if (
        !['http:', 'https:'].includes(parsed.protocol) ||
        parsed.origin !== origin
      ) {
        errors.push(`CORS_ORIGIN entries must be origins without paths (got "${origin}")`);
      }
    } catch {
      errors.push(`CORS_ORIGIN contains an invalid origin ("${origin}")`);
    }
  }
  if (corsOrigins.length === 0) {
    errors.push('CORS_ORIGIN must include at least one trusted origin');
  }

  const logLevel = String(config.LOG_LEVEL ?? 'info').toLowerCase();
  if (!VALID_LOG_LEVELS.includes(logLevel)) {
    errors.push(`LOG_LEVEL must be one of: ${VALID_LOG_LEVELS.join(', ')} (got "${logLevel}")`);
  }

  const refreshExpiresInDays = Number(
    config.JWT_REFRESH_EXPIRES_IN_DAYS ?? 7,
  );

  if (!Number.isSafeInteger(refreshExpiresInDays) || refreshExpiresInDays < 1) {
    errors.push(
      `JWT_REFRESH_EXPIRES_IN_DAYS must be a positive integer (got "${String(config.JWT_REFRESH_EXPIRES_IN_DAYS)}")`,
    );
  }

  const databaseUrl = String(config.DATABASE_URL ?? '');
  if (!databaseUrl.startsWith('postgresql://') && !databaseUrl.startsWith('postgres://')) {
    errors.push('DATABASE_URL must be a PostgreSQL connection string (postgresql://...)');
  }

  if (errors.length > 0) {
    throw new Error(`Invalid environment configuration:\n- ${errors.join('\n- ')}`);
  }

  return config;
}