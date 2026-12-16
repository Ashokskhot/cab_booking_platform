import type { ValidationErrors } from '@/features/auth/validation';
import {
  DOCUMENT_TYPES_WITH_EXPIRY,
  DocumentUploadValidationError,
  validateIsoDateString,
} from '@/services/compliance/documentUpload';
import type {
  ComplianceDocumentType,
  CreateVehicleRequest,
  UpdateDriverProfileRequest,
  VehicleFuelType,
  VehicleType,
} from '@/types/onboarding';

export interface ProfileFormValues {
  fullName: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  country: string;
  postalCode: string;
  drivingExperienceYears: string;
  languagesText: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
}

export interface VehicleFormValues {
  registrationNumber: string;
  vehicleType: VehicleType;
  manufacturer: string;
  model: string;
  manufacturingYear: string;
  seatingCapacity: string;
  fuelType: VehicleFuelType;
  color: string;
}

export const VEHICLE_TYPE_OPTIONS: readonly {
  value: VehicleType;
  label: string;
}[] = [
  { value: 'SEDAN', label: 'Sedan' },
  { value: 'SUV', label: 'SUV' },
  { value: 'HATCHBACK', label: 'Hatchback' },
  { value: 'VAN', label: 'Van' },
  { value: 'MINIBUS', label: 'Minibus' },
  { value: 'BUS', label: 'Bus' },
  { value: 'OTHER', label: 'Other' },
];

export const VEHICLE_FUEL_OPTIONS: readonly {
  value: VehicleFuelType;
  label: string;
}[] = [
  { value: 'PETROL', label: 'Petrol' },
  { value: 'DIESEL', label: 'Diesel' },
  { value: 'CNG', label: 'CNG' },
  { value: 'ELECTRIC', label: 'Electric' },
  { value: 'HYBRID', label: 'Hybrid' },
  { value: 'OTHER', label: 'Other' },
];

const REGISTRATION_PATTERN = /^[A-Za-z0-9 -]+$/;
const INTEGER_PATTERN = /^\d+$/;

export function parseLanguagesInput(raw: string): string[] {
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

export function validateProfileForm(
  values: ProfileFormValues,
): ValidationErrors<ProfileFormValues> {
  const errors: ValidationErrors<ProfileFormValues> = {};

  const fullName = values.fullName.trim();
  if (!fullName) {
    errors.fullName = 'Full name is required.';
  } else if (fullName.length < 2) {
    errors.fullName = 'Full name must be at least 2 characters.';
  } else if (fullName.length > 150) {
    errors.fullName = 'Full name must be 150 characters or fewer.';
  }

  const phone = values.phone.trim();
  if (!phone) {
    errors.phone = 'Phone number is required.';
  } else if (phone.length < 3) {
    errors.phone = 'Phone number must be at least 3 characters.';
  } else if (phone.length > 20) {
    errors.phone = 'Phone number must be 20 characters or fewer.';
  }

  const address = values.address.trim();
  if (!address) {
    errors.address = 'Address is required.';
  } else if (address.length > 2000) {
    errors.address = 'Address must be 2000 characters or fewer.';
  }

  const city = values.city.trim();
  if (!city) {
    errors.city = 'City is required.';
  } else if (city.length > 100) {
    errors.city = 'City must be 100 characters or fewer.';
  }

  const state = values.state.trim();
  if (!state) {
    errors.state = 'State is required.';
  } else if (state.length > 100) {
    errors.state = 'State must be 100 characters or fewer.';
  }

  const country = values.country.trim();
  if (!country) {
    errors.country = 'Country is required.';
  } else if (country.length > 100) {
    errors.country = 'Country must be 100 characters or fewer.';
  }

  const postalCode = values.postalCode.trim();
  if (!postalCode) {
    errors.postalCode = 'Postal code is required.';
  } else if (postalCode.length > 30) {
    errors.postalCode = 'Postal code must be 30 characters or fewer.';
  }

  const expRaw = values.drivingExperienceYears.trim();
  if (expRaw.length === 0) {
    errors.drivingExperienceYears = 'Driving experience (years) is required (0 allowed).';
  } else if (!INTEGER_PATTERN.test(expRaw)) {
    errors.drivingExperienceYears = 'Enter a whole number between 0 and 80.';
  } else {
    const exp = Number.parseInt(expRaw, 10);
    if (exp < 0 || exp > 80) {
      errors.drivingExperienceYears = 'Driving experience must be between 0 and 80 years.';
    }
  }

  const languages = parseLanguagesInput(values.languagesText);
  if (languages.length > 20) {
    errors.languagesText = 'Enter at most 20 languages.';
  } else if (languages.some((language) => language.length > 64)) {
    errors.languagesText = 'Each language must be 64 characters or fewer.';
  }

  const emergencyName = values.emergencyContactName.trim();
  if (!emergencyName) {
    errors.emergencyContactName = 'Emergency contact name is required.';
  } else if (emergencyName.length > 150) {
    errors.emergencyContactName = 'Emergency contact name must be 150 characters or fewer.';
  }

  const emergencyPhone = values.emergencyContactPhone.trim();
  if (!emergencyPhone) {
    errors.emergencyContactPhone = 'Emergency contact phone is required.';
  } else if (emergencyPhone.length > 20) {
    errors.emergencyContactPhone = 'Emergency contact phone must be 20 characters or fewer.';
  }

  return errors;
}

export function toUpdateDriverProfileRequest(
  values: ProfileFormValues,
): UpdateDriverProfileRequest {
  return {
    fullName: values.fullName.trim(),
    phone: values.phone.trim(),
    address: values.address.trim(),
    city: values.city.trim(),
    state: values.state.trim(),
    country: values.country.trim(),
    postalCode: values.postalCode.trim(),
    drivingExperienceYears: Number.parseInt(values.drivingExperienceYears.trim(), 10),
    languages: parseLanguagesInput(values.languagesText),
    emergencyContactName: values.emergencyContactName.trim(),
    emergencyContactPhone: values.emergencyContactPhone.trim(),
  };
}

export function validateVehicleForm(
  values: VehicleFormValues,
  options: {
    requireDifferentRegistrationFrom?: string | null;
    maxYear?: number;
  } = {},
): ValidationErrors<VehicleFormValues> {
  const errors: ValidationErrors<VehicleFormValues> = {};
  const maxYear = options.maxYear ?? new Date().getFullYear();

  const reg = values.registrationNumber.trim().toUpperCase();
  if (!reg) {
    errors.registrationNumber = 'Registration number is required.';
  } else if (reg.length < 2) {
    errors.registrationNumber = 'Registration number must be at least 2 characters.';
  } else if (reg.length > 100) {
    errors.registrationNumber = 'Registration number must be 100 characters or fewer.';
  } else if (!REGISTRATION_PATTERN.test(reg)) {
    errors.registrationNumber = 'Use only letters, numbers, spaces, or hyphens.';
  } else if (
    options.requireDifferentRegistrationFrom &&
    reg === options.requireDifferentRegistrationFrom.trim().toUpperCase()
  ) {
    errors.registrationNumber =
      'Replacement vehicle must use a different registration number.';
  }

  const manufacturer = values.manufacturer.trim();
  if (!manufacturer) {
    errors.manufacturer = 'Manufacturer is required.';
  } else if (manufacturer.length > 100) {
    errors.manufacturer = 'Manufacturer must be 100 characters or fewer.';
  }

  const model = values.model.trim();
  if (!model) {
    errors.model = 'Model is required.';
  } else if (model.length > 100) {
    errors.model = 'Model must be 100 characters or fewer.';
  }

  const yearRaw = values.manufacturingYear.trim();
  if (!yearRaw || !INTEGER_PATTERN.test(yearRaw)) {
    errors.manufacturingYear = `Enter a valid year between 1900 and ${maxYear}.`;
  } else {
    const year = Number.parseInt(yearRaw, 10);
    if (year < 1900 || year > maxYear) {
      errors.manufacturingYear = `Manufacturing year must be between 1900 and ${maxYear}.`;
    }
  }

  const seatsRaw = values.seatingCapacity.trim();
  if (!seatsRaw || !INTEGER_PATTERN.test(seatsRaw)) {
    errors.seatingCapacity = 'Enter seating capacity between 1 and 200.';
  } else {
    const seats = Number.parseInt(seatsRaw, 10);
    if (seats < 1 || seats > 200) {
      errors.seatingCapacity = 'Seating capacity must be between 1 and 200.';
    }
  }

  const color = values.color.trim();
  if (!color) {
    errors.color = 'Colour is required.';
  } else if (color.length > 50) {
    errors.color = 'Colour must be 50 characters or fewer.';
  }

  return errors;
}

export function toVehicleRequest(values: VehicleFormValues): CreateVehicleRequest {
  return {
    registrationNumber: values.registrationNumber.trim().toUpperCase(),
    vehicleType: values.vehicleType,
    manufacturer: values.manufacturer.trim(),
    model: values.model.trim(),
    manufacturingYear: Number.parseInt(values.manufacturingYear.trim(), 10),
    seatingCapacity: Number.parseInt(values.seatingCapacity.trim(), 10),
    fuelType: values.fuelType,
    color: values.color.trim(),
  };
}

export function validateDocumentExpiryInput(
  rawValue: string,
  documentType: ComplianceDocumentType,
  now: Date = new Date(),
): string | null {
  const trimmed = rawValue.trim();
  if (!trimmed) {
    return DOCUMENT_TYPES_WITH_EXPIRY.has(documentType)
      ? 'Expiry date is required (YYYY-MM-DD).'
      : null;
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return 'Use YYYY-MM-DD format (for example 2029-12-31).';
  }

  try {
    validateIsoDateString(trimmed, now);
    return null;
  } catch (error) {
    return error instanceof DocumentUploadValidationError
      ? error.message
      : 'Expiry date is invalid.';
  }
}
