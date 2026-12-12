/**
 * Typed application configuration derived from environment variables.
 * Loaded via ConfigModule `load` and read through ConfigService.
 */
export interface AppConfiguration {
  nodeEnv: string;
  port: number;
  apiPrefix: string;
  corsEnabled: boolean;
  corsOrigins: string[];
  logLevel: string;
  databaseUrl: string;
  jwtRefreshExpiresInDays: number;
  documentStoragePath?: string;
  swaggerEnabled: boolean;
}

export default (): AppConfiguration => ({
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number.parseInt(process.env.PORT ?? '3000', 10),
  apiPrefix: process.env.API_PREFIX ?? 'api/v1',
  corsEnabled: (process.env.CORS_ENABLED ?? 'true').toLowerCase() === 'true',
  corsOrigins: (process.env.CORS_ORIGIN ?? 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  logLevel: process.env.LOG_LEVEL ?? 'info',
  databaseUrl: process.env.DATABASE_URL ?? '',
  jwtRefreshExpiresInDays: Number.parseInt(
    process.env.JWT_REFRESH_EXPIRES_IN_DAYS ?? '7',
    10,
  ),
  documentStoragePath: process.env.DOCUMENT_STORAGE_PATH,
  swaggerEnabled:
    (process.env.SWAGGER_ENABLED ??
      (process.env.NODE_ENV === 'production' ? 'false' : 'true')).toLowerCase() ===
    'true',
});
