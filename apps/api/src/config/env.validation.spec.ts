import { describe, expect, it } from '@jest/globals';
import { validateEnv } from './env.validation.js';

const validConfig = {
  NODE_ENV: 'test',
  PORT: '3000',
  API_PREFIX: 'api/v1',
  CORS_ENABLED: 'true',
  CORS_ORIGIN: 'http://localhost:5173',
  LOG_LEVEL: 'info',
  DATABASE_URL: 'postgresql://cab_booking_user:Cab123@localhost:5432/cab_booking_test',
};

describe('validateEnv', () => {
  describe('JWT_REFRESH_EXPIRES_IN_DAYS', () => {
    it('should accept the default value of 7 days when omitted', () => {
      expect(() => validateEnv(validConfig)).not.toThrow();
    });

    it('should accept a valid custom value', () => {
      expect(() =>
        validateEnv({
          ...validConfig,
          JWT_REFRESH_EXPIRES_IN_DAYS: '30',
        }),
      ).not.toThrow();
    });

    it.each([
      ['zero', '0'],
      ['negative value', '-7'],
      ['decimal value', '7.5'],
      ['non-numeric value', 'abc'],
      ['empty value', ''],
      ['unsafe integer', '9007199254740992'],
    ])('should reject %s', (_description, value) => {
      expect(() =>
        validateEnv({
          ...validConfig,
          JWT_REFRESH_EXPIRES_IN_DAYS: value,
        }),
      ).toThrow(
        'JWT_REFRESH_EXPIRES_IN_DAYS must be a positive integer',
      );
    });
  });
});
