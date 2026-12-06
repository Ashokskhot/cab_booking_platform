-- Operational profiles and compliance models are additive to identity/admin data.

CREATE TYPE "VehicleType" AS ENUM (
    'SEDAN',
    'SUV',
    'HATCHBACK',
    'VAN',
    'MINIBUS',
    'BUS',
    'OTHER'
);

CREATE TYPE "VehicleFuelType" AS ENUM (
    'PETROL',
    'DIESEL',
    'CNG',
    'ELECTRIC',
    'HYBRID',
    'OTHER'
);

CREATE TYPE "VehicleStatus" AS ENUM (
    'CURRENT',
    'REPLACED',
    'DEACTIVATED'
);

CREATE TYPE "VehicleVerificationStatus" AS ENUM (
    'PENDING',
    'APPROVED',
    'REJECTED'
);

CREATE TYPE "ComplianceDocumentType" AS ENUM (
    'DRIVING_LICENCE',
    'IDENTITY_PROOF',
    'ADDRESS_PROOF',
    'PAN',
    'OTHER_DRIVER',
    'VEHICLE_REGISTRATION',
    'VEHICLE_INSURANCE',
    'VEHICLE_FITNESS',
    'VEHICLE_PERMIT',
    'VEHICLE_PUC'
);

CREATE TYPE "ComplianceDocumentStatus" AS ENUM (
    'PENDING',
    'APPROVED',
    'REJECTED',
    'EXPIRED',
    'REPLACED'
);

CREATE TYPE "DocumentReviewDecision" AS ENUM ('APPROVED', 'REJECTED');
CREATE TYPE "VehicleReviewDecision" AS ENUM ('APPROVED', 'REJECTED');

ALTER TYPE "AdminAuditAction" ADD VALUE 'VEHICLE_APPROVED';
ALTER TYPE "AdminAuditAction" ADD VALUE 'VEHICLE_REJECTED';
ALTER TYPE "AdminAuditAction" ADD VALUE 'DRIVER_DOCUMENT_APPROVED';
ALTER TYPE "AdminAuditAction" ADD VALUE 'DRIVER_DOCUMENT_REJECTED';
ALTER TYPE "AdminAuditAction" ADD VALUE 'VEHICLE_DOCUMENT_APPROVED';
ALTER TYPE "AdminAuditAction" ADD VALUE 'VEHICLE_DOCUMENT_REJECTED';

ALTER TYPE "AdminAuditTargetEntity" ADD VALUE 'VEHICLE';
ALTER TYPE "AdminAuditTargetEntity" ADD VALUE 'COMPLIANCE_DOCUMENT';

ALTER TABLE "companies"
    ADD COLUMN "display_name" VARCHAR(200),
    ADD COLUMN "contact_person" VARCHAR(150),
    ADD COLUMN "contact_email" VARCHAR(255),
    ADD COLUMN "business_description" TEXT,
    ADD COLUMN "city" VARCHAR(100),
    ADD COLUMN "state" VARCHAR(100),
    ADD COLUMN "country" VARCHAR(100),
    ADD COLUMN "postal_code" VARCHAR(30),
    ADD COLUMN "tax_registration_number" VARCHAR(100);

CREATE UNIQUE INDEX "companies_tax_registration_number_key"
    ON "companies"("tax_registration_number");

ALTER TABLE "driver_profiles"
    ADD COLUMN "profile_photo_ref" VARCHAR(500),
    ADD COLUMN "address" TEXT,
    ADD COLUMN "city" VARCHAR(100),
    ADD COLUMN "state" VARCHAR(100),
    ADD COLUMN "country" VARCHAR(100),
    ADD COLUMN "postal_code" VARCHAR(30),
    ADD COLUMN "driving_experience_years" INTEGER,
    ADD COLUMN "languages" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    ADD COLUMN "emergency_contact_name" VARCHAR(150),
    ADD COLUMN "emergency_contact_phone" VARCHAR(20);

ALTER TABLE "driver_profiles"
    ADD CONSTRAINT "driver_profiles_driving_experience_years_check"
    CHECK ("driving_experience_years" IS NULL OR "driving_experience_years" >= 0);

CREATE TABLE "vehicles" (
    "id" UUID NOT NULL,
    "driver_profile_id" UUID NOT NULL,
    "registration_number" VARCHAR(100) NOT NULL,
    "vehicle_type" "VehicleType" NOT NULL,
    "manufacturer" VARCHAR(100) NOT NULL,
    "model" VARCHAR(100) NOT NULL,
    "manufacturing_year" INTEGER NOT NULL,
    "seating_capacity" INTEGER NOT NULL,
    "fuel_type" "VehicleFuelType" NOT NULL,
    "color" VARCHAR(50) NOT NULL,
    "status" "VehicleStatus" NOT NULL DEFAULT 'CURRENT',
    "verification_status" "VehicleVerificationStatus" NOT NULL DEFAULT 'PENDING',
    "verified_at" TIMESTAMP(3),
    "verified_by_user_id" UUID,
    "rejection_reason" TEXT,
    "replaces_vehicle_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vehicles_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "vehicles_seating_capacity_check" CHECK ("seating_capacity" > 0),
    CONSTRAINT "vehicles_manufacturing_year_check" CHECK ("manufacturing_year" >= 1900)
);

CREATE UNIQUE INDEX "vehicles_registration_number_key"
    ON "vehicles"("registration_number");

CREATE UNIQUE INDEX "vehicles_replaces_vehicle_id_key"
    ON "vehicles"("replaces_vehicle_id");

CREATE UNIQUE INDEX "vehicles_one_current_per_driver"
    ON "vehicles"("driver_profile_id")
    WHERE "status" = 'CURRENT';

CREATE INDEX "vehicles_driver_profile_id_status_idx"
    ON "vehicles"("driver_profile_id", "status");

CREATE INDEX "vehicles_verification_status_status_idx"
    ON "vehicles"("verification_status", "status");

CREATE INDEX "vehicles_created_at_idx"
    ON "vehicles"("created_at");

ALTER TABLE "vehicles"
    ADD CONSTRAINT "vehicles_driver_profile_id_fkey"
    FOREIGN KEY ("driver_profile_id") REFERENCES "driver_profiles"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "vehicles"
    ADD CONSTRAINT "vehicles_verified_by_user_id_fkey"
    FOREIGN KEY ("verified_by_user_id") REFERENCES "users"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "vehicles"
    ADD CONSTRAINT "vehicles_replaces_vehicle_id_fkey"
    FOREIGN KEY ("replaces_vehicle_id") REFERENCES "vehicles"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "vehicle_review_history" (
    "id" UUID NOT NULL,
    "vehicle_id" UUID NOT NULL,
    "reviewer_user_id" UUID NOT NULL,
    "decision" "VehicleReviewDecision" NOT NULL,
    "reason" TEXT,
    "reviewed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vehicle_review_history_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "vehicle_review_history_vehicle_id_reviewed_at_idx"
    ON "vehicle_review_history"("vehicle_id", "reviewed_at");

CREATE INDEX "vehicle_review_history_reviewer_user_id_idx"
    ON "vehicle_review_history"("reviewer_user_id");

ALTER TABLE "vehicle_review_history"
    ADD CONSTRAINT "vehicle_review_history_vehicle_id_fkey"
    FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "vehicle_review_history"
    ADD CONSTRAINT "vehicle_review_history_reviewer_user_id_fkey"
    FOREIGN KEY ("reviewer_user_id") REFERENCES "users"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "compliance_documents" (
    "id" UUID NOT NULL,
    "driver_profile_id" UUID,
    "vehicle_id" UUID,
    "document_type" "ComplianceDocumentType" NOT NULL,
    "status" "ComplianceDocumentStatus" NOT NULL DEFAULT 'PENDING',
    "storage_key" VARCHAR(255) NOT NULL,
    "mime_type" VARCHAR(100) NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "expires_at" TIMESTAMP(3),
    "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewed_at" TIMESTAMP(3),
    "reviewed_by_user_id" UUID,
    "rejection_reason" TEXT,
    "replaces_document_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "compliance_documents_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "compliance_documents_exactly_one_owner_check"
        CHECK (num_nonnulls("driver_profile_id", "vehicle_id") = 1),
    CONSTRAINT "compliance_documents_type_matches_owner_check"
        CHECK (
            (
                "driver_profile_id" IS NOT NULL
                AND "vehicle_id" IS NULL
                AND "document_type" IN (
                    'DRIVING_LICENCE',
                    'IDENTITY_PROOF',
                    'ADDRESS_PROOF',
                    'PAN',
                    'OTHER_DRIVER'
                )
            )
            OR
            (
                "driver_profile_id" IS NULL
                AND "vehicle_id" IS NOT NULL
                AND "document_type" IN (
                    'VEHICLE_REGISTRATION',
                    'VEHICLE_INSURANCE',
                    'VEHICLE_FITNESS',
                    'VEHICLE_PERMIT',
                    'VEHICLE_PUC'
                )
            )
        ),
    CONSTRAINT "compliance_documents_size_bytes_check" CHECK ("size_bytes" > 0)
);

CREATE UNIQUE INDEX "compliance_documents_storage_key_key"
    ON "compliance_documents"("storage_key");

CREATE UNIQUE INDEX "compliance_documents_replaces_document_id_key"
    ON "compliance_documents"("replaces_document_id");

CREATE UNIQUE INDEX "compliance_documents_current_driver_type_key"
    ON "compliance_documents"("driver_profile_id", "document_type")
    WHERE "driver_profile_id" IS NOT NULL
      AND "vehicle_id" IS NULL
      AND "status" <> 'REPLACED';

CREATE UNIQUE INDEX "compliance_documents_current_vehicle_type_key"
    ON "compliance_documents"("vehicle_id", "document_type")
    WHERE "vehicle_id" IS NOT NULL
      AND "driver_profile_id" IS NULL
      AND "status" <> 'REPLACED';

CREATE INDEX "compliance_documents_driver_profile_id_document_type_status_idx"
    ON "compliance_documents"("driver_profile_id", "document_type", "status");

CREATE INDEX "compliance_documents_vehicle_id_document_type_status_idx"
    ON "compliance_documents"("vehicle_id", "document_type", "status");

CREATE INDEX "compliance_documents_status_submitted_at_idx"
    ON "compliance_documents"("status", "submitted_at");

ALTER TABLE "compliance_documents"
    ADD CONSTRAINT "compliance_documents_driver_profile_id_fkey"
    FOREIGN KEY ("driver_profile_id") REFERENCES "driver_profiles"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "compliance_documents"
    ADD CONSTRAINT "compliance_documents_vehicle_id_fkey"
    FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "compliance_documents"
    ADD CONSTRAINT "compliance_documents_reviewed_by_user_id_fkey"
    FOREIGN KEY ("reviewed_by_user_id") REFERENCES "users"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "compliance_documents"
    ADD CONSTRAINT "compliance_documents_replaces_document_id_fkey"
    FOREIGN KEY ("replaces_document_id") REFERENCES "compliance_documents"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "compliance_document_reviews" (
    "id" UUID NOT NULL,
    "document_id" UUID NOT NULL,
    "reviewer_user_id" UUID NOT NULL,
    "decision" "DocumentReviewDecision" NOT NULL,
    "reason" TEXT,
    "reviewed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "compliance_document_reviews_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "compliance_document_reviews_document_id_reviewed_at_idx"
    ON "compliance_document_reviews"("document_id", "reviewed_at");

CREATE INDEX "compliance_document_reviews_reviewer_user_id_idx"
    ON "compliance_document_reviews"("reviewer_user_id");

ALTER TABLE "compliance_document_reviews"
    ADD CONSTRAINT "compliance_document_reviews_document_id_fkey"
    FOREIGN KEY ("document_id") REFERENCES "compliance_documents"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "compliance_document_reviews"
    ADD CONSTRAINT "compliance_document_reviews_reviewer_user_id_fkey"
    FOREIGN KEY ("reviewer_user_id") REFERENCES "users"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
