import {
  parseLanguagesInput,
  toUpdateDriverProfileRequest,
  toVehicleRequest,
  validateDocumentExpiryInput,
  validateProfileForm,
  validateVehicleForm,
  type ProfileFormValues,
  type VehicleFormValues,
} from '@/features/onboarding/validation';

describe('onboarding validation', () => {
  const validProfile: ProfileFormValues = {
    fullName: 'Alex Driver',
    phone: '9876543210',
    address: '100 Main Street',
    city: 'Pune',
    state: 'Maharashtra',
    country: 'India',
    postalCode: '411001',
    drivingExperienceYears: '0',
    languagesText: 'English, Hindi',
    emergencyContactName: 'Jordan Driver',
    emergencyContactPhone: '9876543211',
  };

  const validVehicle: VehicleFormValues = {
    registrationNumber: 'mh12 ab 1234',
    vehicleType: 'SEDAN',
    manufacturer: 'Toyota',
    model: 'Etios',
    manufacturingYear: '2023',
    seatingCapacity: '4',
    fuelType: 'DIESEL',
    color: 'White',
  };

  describe('validateProfileForm', () => {
    it('accepts valid mandatory fields including 0 driving experience years', () => {
      expect(validateProfileForm(validProfile)).toEqual({});
      expect(toUpdateDriverProfileRequest(validProfile)).toEqual({
        fullName: 'Alex Driver',
        phone: '9876543210',
        address: '100 Main Street',
        city: 'Pune',
        state: 'Maharashtra',
        country: 'India',
        postalCode: '411001',
        drivingExperienceYears: 0,
        languages: ['English', 'Hindi'],
        emergencyContactName: 'Jordan Driver',
        emergencyContactPhone: '9876543211',
      });
    });

    it('rejects missing mandatory fields and length violations', () => {
      const errors = validateProfileForm({
        ...validProfile,
        fullName: 'A',
        phone: '12',
        address: ' ',
        city: '',
        state: 'x'.repeat(101),
        country: '',
        postalCode: 'p'.repeat(31),
        drivingExperienceYears: '',
        languagesText: Array.from({ length: 21 }, (_, i) => `L${i}`).join(','),
        emergencyContactName: '',
        emergencyContactPhone: '',
      });

      expect(errors.fullName).toBeDefined();
      expect(errors.phone).toBeDefined();
      expect(errors.address).toBeDefined();
      expect(errors.city).toBeDefined();
      expect(errors.state).toBeDefined();
      expect(errors.country).toBeDefined();
      expect(errors.postalCode).toBeDefined();
      expect(errors.drivingExperienceYears).toBeDefined();
      expect(errors.languagesText).toBeDefined();
      expect(errors.emergencyContactName).toBeDefined();
      expect(errors.emergencyContactPhone).toBeDefined();
    });

    it('rejects negative, non-integer, or > 80 driving experience', () => {
      expect(
        validateProfileForm({ ...validProfile, drivingExperienceYears: '-1' })
          .drivingExperienceYears,
      ).toBeDefined();
      expect(
        validateProfileForm({ ...validProfile, drivingExperienceYears: '81' })
          .drivingExperienceYears,
      ).toBeDefined();
      expect(
        validateProfileForm({ ...validProfile, drivingExperienceYears: '2.5' })
          .drivingExperienceYears,
      ).toBeDefined();
      expect(parseLanguagesInput(' English , , Hindi ')).toEqual([
        'English',
        'Hindi',
      ]);
    });
  });

  describe('validateVehicleForm', () => {
    it('normalizes valid vehicle payload and rejects invalid patterns or bounds', () => {
      expect(validateVehicleForm(validVehicle, { maxYear: 2026 })).toEqual({});
      expect(toVehicleRequest(validVehicle).registrationNumber).toBe(
        'MH12 AB 1234',
      );

      const invalid = validateVehicleForm(
        {
          ...validVehicle,
          registrationNumber: 'MH@12!',
          manufacturer: '',
          model: '',
          manufacturingYear: '1899',
          seatingCapacity: '201',
          color: '',
        },
        { maxYear: 2026 },
      );

      expect(invalid.registrationNumber).toBeDefined();
      expect(invalid.manufacturer).toBeDefined();
      expect(invalid.model).toBeDefined();
      expect(invalid.manufacturingYear).toBeDefined();
      expect(invalid.seatingCapacity).toBeDefined();
      expect(invalid.color).toBeDefined();
    });

    it('requires replacement registration number to differ from current vehicle', () => {
      const samePlate = validateVehicleForm(validVehicle, {
        requireDifferentRegistrationFrom: 'MH12 AB 1234',
        maxYear: 2026,
      });
      expect(samePlate.registrationNumber).toContain('different');

      const differentPlate = validateVehicleForm(
        { ...validVehicle, registrationNumber: 'MH12 CD 9999' },
        { requireDifferentRegistrationFrom: 'MH12 AB 1234', maxYear: 2026 },
      );
      expect(differentPlate.registrationNumber).toBeUndefined();
    });
  });

  describe('validateDocumentExpiryInput', () => {
    const fixedNow = new Date('2026-12-14T12:00:00.000Z');

    it('rejects impossible calendar dates, past dates, and missing mandatory expiry', () => {
      expect(
        validateDocumentExpiryInput('', 'DRIVING_LICENCE', fixedNow),
      ).toBeDefined();
      expect(
        validateDocumentExpiryInput('2027-02-30', 'DRIVING_LICENCE', fixedNow),
      ).toContain('valid calendar date');
      expect(
        validateDocumentExpiryInput('2026-01-01', 'VEHICLE_INSURANCE', fixedNow),
      ).toContain('future');
      expect(
        validateDocumentExpiryInput('12/31/2029', 'VEHICLE_PUC', fixedNow),
      ).toContain('YYYY-MM-DD');

      expect(
        validateDocumentExpiryInput('2029-12-31', 'DRIVING_LICENCE', fixedNow),
      ).toBeNull();
      expect(
        validateDocumentExpiryInput('', 'IDENTITY_PROOF', fixedNow),
      ).toBeNull();
    });
  });
});
