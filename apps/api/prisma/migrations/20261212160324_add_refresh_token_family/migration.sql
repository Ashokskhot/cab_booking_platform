-- Add family_id as nullable initially so existing records can be backfilled.
ALTER TABLE "refresh_tokens"
ADD COLUMN "family_id" UUID;

-- Give every existing refresh token its own family.
-- Historical session relationships cannot be reliably reconstructed.
UPDATE "refresh_tokens"
SET "family_id" = gen_random_uuid()
WHERE "family_id" IS NULL;

-- Require family_id for all future refresh tokens.
ALTER TABLE "refresh_tokens"
ALTER COLUMN "family_id" SET NOT NULL;

-- Index active tokens by session family.
CREATE INDEX "refresh_tokens_family_id_revoked_at_idx"
ON "refresh_tokens"("family_id", "revoked_at");
