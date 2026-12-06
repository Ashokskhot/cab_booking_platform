/* eslint-disable @typescript-eslint/no-require-imports */
/* global __dirname, process, URL */
const dotenv = require('dotenv');
const path = require('node:path');

const envPath = path.resolve(__dirname, '../.env.test');

dotenv.config({
  path: envPath,
  override: true,
});

// Keep integration configuration explicit even if the host environment has a wildcard.
process.env.CORS_ORIGIN = 'http://localhost:5173';

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error('DATABASE_URL is missing from .env.test');
}

const databaseName = new URL(databaseUrl).pathname.replace(/^\//, '');

if (databaseName !== 'cab_booking_test') {
  throw new Error(
    `Integration tests must use cab_booking_test. Received: ${databaseName}`,
  );
}
