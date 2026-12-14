-- CreateEnum
CREATE TYPE "DriverOnboardingStatus" AS ENUM ('PENDING_SUBMISSION', 'PENDING_REVIEW', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "DriverVerificationDecision" AS ENUM ('SUBMITTED', 'RESUBMITTED', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "driver_profiles" ADD COLUMN     "onboarding_status" "DriverOnboardingStatus" NOT NULL DEFAULT 'PENDING_SUBMISSION',
ADD COLUMN     "onboarding_submitted_at" TIMESTAMP(3),
ADD COLUMN     "rejection_reason" TEXT;

-- CreateTable
CREATE TABLE "driver_verification_history" (
    "id" UUID NOT NULL,
    "driver_profile_id" UUID NOT NULL,
    "actor_user_id" UUID NOT NULL,
    "decision" "DriverVerificationDecision" NOT NULL,
    "reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "driver_verification_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "driver_verification_history_driver_profile_id_created_at_idx" ON "driver_verification_history"("driver_profile_id", "created_at");

-- CreateIndex
CREATE INDEX "driver_verification_history_actor_user_id_idx" ON "driver_verification_history"("actor_user_id");

-- CreateIndex
CREATE INDEX "driver_profiles_onboarding_status_idx" ON "driver_profiles"("onboarding_status");

-- AddForeignKey
ALTER TABLE "driver_verification_history" ADD CONSTRAINT "driver_verification_history_driver_profile_id_fkey" FOREIGN KEY ("driver_profile_id") REFERENCES "driver_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_verification_history" ADD CONSTRAINT "driver_verification_history_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Backfill onboarding_status for existing driver_profiles safely.
UPDATE "driver_profiles" AS dp
SET "onboarding_status" = CASE
  WHEN u."status" = 'REJECTED' THEN 'REJECTED'::"DriverOnboardingStatus"
  WHEN dp."verified_at" IS NOT NULL OR u."status" = 'ACTIVE' THEN 'APPROVED'::"DriverOnboardingStatus"
  ELSE 'PENDING_SUBMISSION'::"DriverOnboardingStatus"
END
FROM "users" AS u
WHERE u."id" = dp."user_id";
