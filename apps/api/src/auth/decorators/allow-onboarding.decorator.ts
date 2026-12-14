import { SetMetadata } from '@nestjs/common';

export const ALLOW_ONBOARDING_KEY = 'allowOnboarding';

/**
 * Allows DRIVER accounts in PENDING_VERIFICATION or REJECTED status to access
 * explicitly permitted onboarding, correction, and resubmission endpoints.
 * All other authenticated endpoints deny non-ACTIVE accounts by default.
 */
export const AllowOnboarding = () => SetMetadata(ALLOW_ONBOARDING_KEY, true);
