import type { UserRole, UserStatus } from '@/types/auth';

export type DriverOnboardingStatus =
  | 'PENDING_SUBMISSION'
  | 'PENDING_REVIEW'
  | 'APPROVED'
  | 'REJECTED';

export type DriverVerificationDecision =
  | 'SUBMITTED'
  | 'RESUBMITTED'
  | 'APPROVED'
  | 'REJECTED';

export type VehicleType =
  | 'SEDAN'
  | 'SUV'
  | 'HATCHBACK'
  | 'VAN'
  | 'MINIBUS'
  | 'BUS'
  | 'OTHER';

export type VehicleFuelType =
  | 'PETROL'
  | 'DIESEL'
  | 'CNG'
  | 'ELECTRIC'
  | 'HYBRID'
  | 'OTHER';

export type VehicleStatus = 'CURRENT' | 'REPLACED' | 'DEACTIVATED';

export type VehicleVerificationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export type VehicleReviewDecision = 'APPROVED' | 'REJECTED';

export type DriverComplianceDocumentType =
  | 'DRIVING_LICENCE'
  | 'IDENTITY_PROOF'
  | 'ADDRESS_PROOF'
  | 'PAN'
  | 'OTHER_DRIVER';

export type VehicleComplianceDocumentType =
  | 'VEHICLE_REGISTRATION'
  | 'VEHICLE_INSURANCE'
  | 'VEHICLE_FITNESS'
  | 'VEHICLE_PERMIT'
  | 'VEHICLE_PUC';

export type ComplianceDocumentType =
  | DriverComplianceDocumentType
  | VehicleComplianceDocumentType;

export type ComplianceDocumentStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'EXPIRED'
  | 'REPLACED';

export interface UpdateDriverProfileRequest {
  fullName?: string;
  phone?: string;
  profilePhotoRef?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  postalCode?: string | null;
  drivingExperienceYears?: number | null;
  languages?: string[];
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
}

export interface DriverProfileResponse {
  id: string;
  fullName: string;
  phone: string;
  profilePhotoRef: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  postalCode: string | null;
  drivingExperienceYears: number | null;
  languages: string[];
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  onboardingStatus: DriverOnboardingStatus;
  onboardingSubmittedAt: string | null;
  rejectionReason: string | null;
  isVerified: boolean;
  verifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentEligibilityItem {
  documentType: ComplianceDocumentType;
  label: string;
  required: boolean;
  requiresExpiry: boolean;
  documentId: string | null;
  status: ComplianceDocumentStatus | 'MISSING';
  expiresAt: string | null;
  isExpired: boolean;
  rejectionReason: string | null;
  satisfiedForSubmission: boolean;
  satisfiedForApproval: boolean;
}

export interface VehicleEligibilitySummary {
  id: string;
  registrationNumber: string;
  vehicleType: VehicleType;
  verificationStatus: VehicleVerificationStatus;
  rejectionReason: string | null;
}

export interface DriverEligibilityReport {
  driverProfileId: string;
  userId: string;
  accountStatus: UserStatus;
  onboardingStatus: DriverOnboardingStatus;
  profileComplete: boolean;
  missingProfileFields: string[];
  driverDocuments: DocumentEligibilityItem[];
  currentVehicle: VehicleEligibilitySummary | null;
  vehicleDocuments: DocumentEligibilityItem[];
  canSubmitOnboarding: boolean;
  submissionBlockers: string[];
  canApproveVehicle: boolean;
  vehicleApprovalBlockers: string[];
  canApproveDriverOnboarding: boolean;
  approvalBlockers: string[];
  dispatchEligible: boolean;
  dispatchBlockers: string[];
}

export interface DriverVerificationHistoryActor {
  id: string;
  role: UserRole;
}

export interface DriverVerificationHistoryItem {
  id: string;
  decision: DriverVerificationDecision;
  reason: string | null;
  createdAt: string;
  actor: DriverVerificationHistoryActor;
}

export interface DriverOnboardingResponse {
  driverProfileId: string;
  accountStatus: UserStatus;
  onboardingStatus: DriverOnboardingStatus;
  onboardingSubmittedAt: string | null;
  rejectionReason: string | null;
  verifiedAt: string | null;
  verificationHistory: DriverVerificationHistoryItem[];
  eligibility: DriverEligibilityReport;
}

export interface CreateVehicleRequest {
  registrationNumber: string;
  vehicleType: VehicleType;
  manufacturer: string;
  model: string;
  manufacturingYear: number;
  seatingCapacity: number;
  fuelType: VehicleFuelType;
  color: string;
}

export type UpdateVehicleRequest = Partial<CreateVehicleRequest>;

export interface VehicleReviewHistoryItem {
  decision: VehicleReviewDecision;
  reason: string | null;
  reviewedAt: string;
}

export interface VehicleDocumentSummary {
  id: string;
  documentType: ComplianceDocumentType;
  status: ComplianceDocumentStatus;
  mimeType: string;
  sizeBytes: number;
  expiresAt: string | null;
  submittedAt: string;
  reviewedAt: string | null;
  rejectionReason: string | null;
}

export interface VehicleResponse {
  id: string;
  registrationNumber: string;
  vehicleType: VehicleType;
  manufacturer: string;
  model: string;
  manufacturingYear: number;
  seatingCapacity: number;
  fuelType: VehicleFuelType;
  color: string;
  status: VehicleStatus;
  verificationStatus: VehicleVerificationStatus;
  verifiedAt: string | null;
  rejectionReason: string | null;
  replacesVehicleId: string | null;
  createdAt: string;
  updatedAt: string;
  reviewHistory: VehicleReviewHistoryItem[];
  documents: VehicleDocumentSummary[];
}

export interface ReactNativeFilePart {
  uri: string;
  name: string;
  type: string;
}

export interface UploadComplianceDocumentRequest {
  documentType: ComplianceDocumentType;
  expiresAt?: string | null;
  file: ReactNativeFilePart;
}

export interface ComplianceDocumentResponse {
  id: string;
  driverProfileId: string | null;
  vehicleId: string | null;
  documentType: ComplianceDocumentType;
  status: ComplianceDocumentStatus;
  mimeType: string;
  sizeBytes: number;
  expiresAt: string | null;
  submittedAt: string;
  reviewedAt: string | null;
  rejectionReason: string | null;
  replacesDocumentId: string | null;
  createdAt: string;
  updatedAt: string;
}
