/* global process, URL, console */
import dotenv from 'dotenv';
import path from 'node:path';

const envPath = path.resolve(process.cwd(), '.env.test');

const result = dotenv.config({
  path: envPath,
  override: true,
  quiet: true,
});

if (result.error) {
  throw new Error(`Could not load test environment: ${envPath}`);
}

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is missing from .env.test');
}

const databaseName = new URL(process.env.DATABASE_URL)
  .pathname
  .replace(/^\//, '');

if (databaseName !== 'cab_booking_test') {
  throw new Error(
    `Integration tests blocked. Expected cab_booking_test, received ${databaseName}`,
  );
}

console.log('Integration test database verified: cab_booking_test');
