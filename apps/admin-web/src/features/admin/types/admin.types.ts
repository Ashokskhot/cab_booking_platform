export type UserStatus =
  | 'PENDING_APPROVAL'
  | 'PENDING_VERIFICATION'
  | 'ACTIVE'
  | 'REJECTED'
  | 'SUSPENDED';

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
};

export type DriverSummary = {
  id: string;
  name: string;
  phone: string;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  verifiedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  verificationStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | 'NOT_VERIFIED';
  user: { id: string; email: string; status: UserStatus };
  vehicles: DriverVehicleSummary[];
};

export type DriverDetail = Omit<DriverSummary, 'vehicles'> & {
  address?: string | null;
  postalCode?: string | null;
  drivingExperienceYears?: number | null;
  languages: string[];
  vehicles: DriverVehicleDetail[];
  documents: Array<{
    id: string;
    documentType: string;
    status: string;
    expiresAt?: string | null;
    submittedAt: string;
    vehicleId?: string | null;
  }>;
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
};

export type DocumentSummary = {
  id: string;
  driverProfileId: string;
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
  createdAt: string;
  updatedAt: string;
  driverProfile: {
    id: string;
    name: string;
    user: { id: string; email: string; status: UserStatus };
  };
  vehicle?: {
    id: string;
    registrationNumber: string;
    status: string;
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
