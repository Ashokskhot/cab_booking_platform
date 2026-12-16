export type UserStatus =
  | 'PENDING_APPROVAL'
  | 'PENDING_VERIFICATION'
  | 'ACTIVE'
  | 'REJECTED'
  | 'SUSPENDED';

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

export type DocumentEligibilityItem = {
  documentType: string;
  label: string;
  required: boolean;
  requiresExpiry: boolean;
  documentId: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED' | 'REPLACED' | 'MISSING';
  expiresAt?: string | null;
  isExpired: boolean;
  rejectionReason?: string | null;
  satisfiedForSubmission: boolean;
  satisfiedForApproval: boolean;
};

export type VehicleEligibilitySummary = {
  id: string;
  registrationNumber: string;
  vehicleType: string;
  verificationStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
  rejectionReason?: string | null;
};

export type VehicleEligibilityReport = {
  vehicle: VehicleEligibilitySummary;
  documents: DocumentEligibilityItem[];
  canApproveVehicle: boolean;
  vehicleApprovalBlockers: string[];
};

export type DriverEligibilityReport = {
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
};

export type DriverVehicleSummary = {
  id: string;
  registrationNumber: string;
  manufacturer: string;
  model: string;
  vehicleType: string;
  status: 'CURRENT' | 'REPLACED' | 'DEACTIVATED';
  verificationStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
};

export type DriverVehicleDetail = DriverVehicleSummary & {
  createdAt: string;
  rejectionReason?: string | null;
  replacesVehicleId?: string | null;
};

export type DriverSummary = {
  id: string;
  name: string;
  phone: string;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  onboardingStatus: DriverOnboardingStatus;
  onboardingSubmittedAt?: string | null;
  rejectionReason?: string | null;
  verifiedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  verificationStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | 'NOT_VERIFIED';
  user: { id: string; email: string; status: UserStatus };
  vehicles: DriverVehicleSummary[];
};

export type DriverVerificationHistoryItem = {
  id: string;
  decision: DriverVerificationDecision;
  reason?: string | null;
  createdAt: string;
  actor: { id: string; email: string; role: string };
};

export type DriverDocumentItem = {
  id: string;
  documentType: string;
  status: string;
  expiresAt?: string | null;
  submittedAt: string;
  rejectionReason?: string | null;
  replacesDocumentId?: string | null;
  vehicleId?: string | null;
};

export type DriverDetail = Omit<DriverSummary, 'vehicles'> & {
  profilePhotoRef?: string | null;
  address?: string | null;
  postalCode?: string | null;
  drivingExperienceYears?: number | null;
  languages: string[];
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  vehicles: DriverVehicleDetail[];
  documents: DriverDocumentItem[];
  vehicleDocuments?: DriverDocumentItem[];
  verificationHistory?: DriverVerificationHistoryItem[];
  eligibility?: DriverEligibilityReport;
  activity: Array<{
    id: string;
    action: string;
    details?: string | null;
    createdAt: string;
    actor: { id: string; email: string };
  }>;
};

export type VehicleSummary = {
  id: string;
  driverProfileId: string;
  registrationNumber: string;
  vehicleType: string;
  manufacturer?: string | null;
  model?: string | null;
  manufacturingYear?: number | null;
  seatingCapacity?: number | null;
  fuelType?: string | null;
  color?: string | null;
  status: 'CURRENT' | 'REPLACED' | 'DEACTIVATED';
  verificationStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
  verifiedAt?: string | null;
  rejectionReason?: string | null;
  replacesVehicleId?: string | null;
  replacedBy?: {
    id: string;
    registrationNumber: string;
    status: 'CURRENT' | 'REPLACED' | 'DEACTIVATED';
    verificationStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
    createdAt: string;
  } | null;
  createdAt: string;
  updatedAt: string;
  driver: {
    id: string;
    name: string;
    user: { id: string; email: string; status: UserStatus };
  };
  documents?: DocumentSummary[];
  reviewHistory?: Array<{
    decision: 'APPROVED' | 'REJECTED';
    reason?: string | null;
    reviewedAt: string;
    reviewer: { id: string; email: string };
  }>;
  eligibility?: VehicleEligibilityReport;
};

export type DocumentDriverSummary = {
  id: string;
  name: string;
  user: { id: string; email: string; status?: UserStatus };
};

export type DocumentSummary = {
  id: string;
  driverProfileId: string | null;
  vehicleId?: string | null;
  documentType: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED' | 'REPLACED';
  mimeType: string;
  sizeBytes: number;
  expiresAt?: string | null;
  submittedAt: string;
  reviewedAt?: string | null;
  rejectionReason?: string | null;
  replacesDocumentId?: string | null;
  replaces?: {
    id: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED' | 'REPLACED';
    rejectionReason?: string | null;
    submittedAt: string;
    reviewedAt?: string | null;
  } | null;
  replacedBy?: {
    id: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED' | 'REPLACED';
    submittedAt: string;
  } | null;
  createdAt: string;
  updatedAt: string;
  driverProfile: DocumentDriverSummary | null;
  vehicle?: {
    id: string;
    registrationNumber: string;
    status: string;
    driver?: DocumentDriverSummary | null;
  } | null;
  reviews?: Array<{
    decision: 'APPROVED' | 'REJECTED';
    reason?: string | null;
    reviewedAt: string;
    reviewer: { id: string; email: string };
  }>;
};

export type AuditLog = {
  id: string;
  createdAt: string;
  action: string;
  targetEntity: string;
  targetEntityId: string;
  details?: string | null;
  actor: { id: string; email: string } | null;
  target: { id: string; email: string; role: string } | null;
};

export type CompanyProfile = {
  id: string;
  legalName: string;
  displayName?: string | null;
  registrationNumber?: string | null;
  phone: string;
  address: string;
  contactPerson?: string | null;
  contactEmail?: string | null;
  businessDescription?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  postalCode?: string | null;
  taxRegistrationNumber?: string | null;
  createdAt: string;
  updatedAt: string;
  user: { id: string; email: string; status: UserStatus; createdAt: string };
  approvalHistory: Array<{
    id: string;
    decision: 'APPROVED' | 'REJECTED';
    remarks?: string | null;
    createdAt: string;
    reviewer: { id: string; email: string };
  }>;
};

export type CompanySummary = {
  id: string;
  name: string;
  displayName?: string | null;
  registrationNumber?: string | null;
  phone: string;
  contactPerson?: string | null;
  contactEmail?: string | null;
  approvalStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
  createdAt: string;
  user: {
    id: string;
    email: string;
    status: UserStatus;
    createdAt: string;
  };
};

export type PlatformUser = {
  id: string;
  email: string;
  role: 'SUPER_ADMIN' | 'TRAVEL_COMPANY' | 'DRIVER';
  status: UserStatus;
  createdAt: string;
  company?: { id: string; name: string; displayName?: string | null } | null;
  driverProfile?: { id: string; name: string } | null;
};
