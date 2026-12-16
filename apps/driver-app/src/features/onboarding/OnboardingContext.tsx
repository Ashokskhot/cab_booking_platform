import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { useAuth } from '@/features/auth/AuthContext';
import { complianceApi } from '@/services/compliance/complianceApi';
import { onboardingApi } from '@/services/onboarding/onboardingApi';
import { ApiClientError } from '@/types/api';
import type {
  ComplianceDocumentResponse,
  DriverOnboardingResponse,
  DriverProfileResponse,
  VehicleResponse,
} from '@/types/onboarding';

export type OnboardingLoadStatus = 'idle' | 'loading' | 'ready' | 'error';

export type OnboardingResourceKey =
  | 'onboarding'
  | 'profile'
  | 'vehicle'
  | 'driverDocuments'
  | 'vehicleDocuments';

export type OnboardingResourceErrors = Partial<Record<OnboardingResourceKey, string>>;

export interface OnboardingServices {
  getOnboardingStatus: typeof onboardingApi.getOnboardingStatus;
  getProfile: typeof onboardingApi.getProfile;
  getCurrentVehicle: typeof onboardingApi.getCurrentVehicle;
  submitOnboarding: typeof onboardingApi.submitOnboarding;
  listDriverDocuments: typeof complianceApi.listDriverDocuments;
  listCurrentVehicleDocuments: typeof complianceApi.listCurrentVehicleDocuments;
}

export interface OnboardingContextValue {
  onboarding: DriverOnboardingResponse | null;
  profile: DriverProfileResponse | null;
  vehicle: VehicleResponse | null;
  driverDocuments: ComplianceDocumentResponse[];
  vehicleDocuments: ComplianceDocumentResponse[];
  status: OnboardingLoadStatus;
  error: string | null;
  resourceErrors: OnboardingResourceErrors;
  isRefreshing: boolean;
  isSubmitting: boolean;
  isEditLocked: boolean;
  refreshAll: () => Promise<void>;
  syncAfterMutation: () => Promise<void>;
  submitApplication: () => Promise<DriverOnboardingResponse>;
}

interface OnboardingSessionState {
  sessionUserId: string | null;
  onboarding: DriverOnboardingResponse | null;
  profile: DriverProfileResponse | null;
  vehicle: VehicleResponse | null;
  driverDocuments: ComplianceDocumentResponse[];
  vehicleDocuments: ComplianceDocumentResponse[];
  status: OnboardingLoadStatus;
  error: string | null;
  resourceErrors: OnboardingResourceErrors;
}

const EMPTY_SESSION_STATE: OnboardingSessionState = {
  sessionUserId: null,
  onboarding: null,
  profile: null,
  vehicle: null,
  driverDocuments: [],
  vehicleDocuments: [],
  status: 'idle',
  error: null,
  resourceErrors: {},
};

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

export interface OnboardingProviderProps {
  children: ReactNode;
  services?: Partial<OnboardingServices>;
}

function toErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiClientError) {
    return error.message;
  }
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return fallback;
}

function isNotFoundError(error: unknown): boolean {
  return error instanceof ApiClientError && error.statusCode === 404;
}

export function OnboardingProvider({
  children,
  services,
}: OnboardingProviderProps) {
  const { status: authStatus, user, refreshCurrentUser } = useAuth();
  const resolvedServices = useMemo<OnboardingServices>(
    () => ({
      getOnboardingStatus:
        services?.getOnboardingStatus ?? onboardingApi.getOnboardingStatus,
      getProfile: services?.getProfile ?? onboardingApi.getProfile,
      getCurrentVehicle:
        services?.getCurrentVehicle ?? onboardingApi.getCurrentVehicle,
      submitOnboarding:
        services?.submitOnboarding ?? onboardingApi.submitOnboarding,
      listDriverDocuments:
        services?.listDriverDocuments ?? complianceApi.listDriverDocuments,
      listCurrentVehicleDocuments:
        services?.listCurrentVehicleDocuments ??
        complianceApi.listCurrentVehicleDocuments,
    }),
    [services],
  );

  const activeUserId = authStatus === 'authenticated' ? (user?.id ?? null) : null;

  const [sessionState, setSessionState] = useState<OnboardingSessionState>(
    EMPTY_SESSION_STATE,
  );
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isMountedRef = useRef(true);
  const sessionSeqRef = useRef(0);
  const inFlightLoadRef = useRef<Promise<void> | null>(null);
  const inFlightSubmitRef = useRef<Promise<DriverOnboardingResponse> | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadAll = useCallback(
    async (mode: 'initial' | 'refresh', targetUserId: string) => {
      if (inFlightLoadRef.current) {
        return inFlightLoadRef.current;
      }

      const activeSeq = sessionSeqRef.current;

      if (mode === 'refresh' && isMountedRef.current) {
        setIsRefreshing(true);
      }

      const task = (async () => {
        const [
          onboardingRes,
          profileRes,
          vehicleRes,
          driverDocsRes,
          vehicleDocsRes,
        ] = await Promise.allSettled([
          resolvedServices.getOnboardingStatus(),
          resolvedServices.getProfile(),
          resolvedServices.getCurrentVehicle(),
          resolvedServices.listDriverDocuments(),
          resolvedServices.listCurrentVehicleDocuments(),
        ]);

        if (!isMountedRef.current || activeSeq !== sessionSeqRef.current) {
          return;
        }

        const nextResourceErrors: OnboardingResourceErrors = {};

        let nextOnboarding: DriverOnboardingResponse | null = null;
        if (onboardingRes.status === 'fulfilled') {
          nextOnboarding = onboardingRes.value;
        } else {
          nextResourceErrors.onboarding = toErrorMessage(
            onboardingRes.reason,
            'Unable to load onboarding status.',
          );
        }

        let nextProfile: DriverProfileResponse | null = null;
        if (profileRes.status === 'fulfilled') {
          nextProfile = profileRes.value;
        } else {
          nextResourceErrors.profile = toErrorMessage(
            profileRes.reason,
            'Unable to load driver profile.',
          );
        }

        let nextVehicle: VehicleResponse | null = null;
        if (vehicleRes.status === 'fulfilled') {
          nextVehicle = vehicleRes.value;
        } else if (!isNotFoundError(vehicleRes.reason)) {
          nextResourceErrors.vehicle = toErrorMessage(
            vehicleRes.reason,
            'Unable to load vehicle details.',
          );
        }

        let nextDriverDocs: ComplianceDocumentResponse[] = [];
        if (driverDocsRes.status === 'fulfilled') {
          nextDriverDocs = driverDocsRes.value.filter(
            (doc) =>
              doc.driverProfileId !== null &&
              doc.vehicleId === null &&
              doc.status !== 'REPLACED',
          );
        } else {
          nextResourceErrors.driverDocuments = toErrorMessage(
            driverDocsRes.reason,
            'Unable to load personal documents.',
          );
        }

        let nextVehicleDocs: ComplianceDocumentResponse[] = [];
        if (vehicleDocsRes.status === 'fulfilled') {
          nextVehicleDocs = vehicleDocsRes.value.filter(
            (doc) => doc.status !== 'REPLACED',
          );
        } else if (!isNotFoundError(vehicleDocsRes.reason)) {
          nextResourceErrors.vehicleDocuments = toErrorMessage(
            vehicleDocsRes.reason,
            'Unable to load vehicle documents.',
          );
        }

        const coreFailed =
          onboardingRes.status === 'rejected' && profileRes.status === 'rejected';

        setSessionState((prev) => {
          const sameSession = prev.sessionUserId === targetUserId;
          return {
            sessionUserId: targetUserId,
            onboarding:
              nextOnboarding ?? (sameSession ? prev.onboarding : null),
            profile: nextProfile ?? (sameSession ? prev.profile : null),
            vehicle:
              vehicleRes.status === 'fulfilled' || isNotFoundError(vehicleRes.reason)
                ? nextVehicle
                : sameSession
                  ? prev.vehicle
                  : null,
            driverDocuments:
              driverDocsRes.status === 'fulfilled'
                ? nextDriverDocs
                : sameSession
                  ? prev.driverDocuments
                  : [],
            vehicleDocuments:
              vehicleDocsRes.status === 'fulfilled' ||
              isNotFoundError(vehicleDocsRes.reason)
                ? nextVehicleDocs
                : sameSession
                  ? prev.vehicleDocuments
                  : [],
            resourceErrors: nextResourceErrors,
            error: coreFailed
              ? (nextResourceErrors.onboarding ??
                  nextResourceErrors.profile ??
                  'Unable to load onboarding details.')
              : null,
            status: coreFailed ? 'error' : 'ready',
          };
        });
      })().finally(() => {
        if (inFlightLoadRef.current === task) {
          inFlightLoadRef.current = null;
        }
        if (isMountedRef.current && activeSeq === sessionSeqRef.current) {
          setIsRefreshing(false);
        }
      });

      inFlightLoadRef.current = task;
      return task;
    },
    [resolvedServices],
  );

  useEffect(() => {
    sessionSeqRef.current += 1;
    inFlightLoadRef.current = null;
    inFlightSubmitRef.current = null;

    if (activeUserId) {
      void loadAll('initial', activeUserId);
    }
  }, [activeUserId, loadAll]);

  const refreshAll = useCallback(async () => {
    if (!activeUserId) return;
    await loadAll('refresh', activeUserId);
  }, [activeUserId, loadAll]);

  const syncAfterMutation = useCallback(async () => {
    if (!activeUserId) return;
    await loadAll('refresh', activeUserId);
  }, [activeUserId, loadAll]);

  const submitApplication = useCallback(async (): Promise<DriverOnboardingResponse> => {
    if (inFlightSubmitRef.current) {
      return inFlightSubmitRef.current;
    }

    const activeSeq = sessionSeqRef.current;
    const targetUserId = activeUserId;

    const task = (async () => {
      if (isMountedRef.current) {
        setIsSubmitting(true);
      }

      const submitted = await resolvedServices.submitOnboarding();
      if (!isMountedRef.current || activeSeq !== sessionSeqRef.current) {
        return submitted;
      }

      if (targetUserId) {
        setSessionState((prev) =>
          prev.sessionUserId === targetUserId
            ? { ...prev, onboarding: submitted }
            : prev,
        );
        await Promise.allSettled([
          refreshCurrentUser(),
          loadAll('refresh', targetUserId),
        ]);
      }
      return submitted;
    })();

    inFlightSubmitRef.current = task;
    return task.finally(() => {
      if (inFlightSubmitRef.current === task) {
        inFlightSubmitRef.current = null;
      }
      if (isMountedRef.current && activeSeq === sessionSeqRef.current) {
        setIsSubmitting(false);
      }
    });
  }, [activeUserId, resolvedServices, refreshCurrentUser, loadAll]);

  const effectiveState = useMemo<OnboardingSessionState>(() => {
    if (!activeUserId) {
      return EMPTY_SESSION_STATE;
    }
    return sessionState.sessionUserId === activeUserId
      ? sessionState
      : { ...EMPTY_SESSION_STATE, status: 'loading' };
  }, [activeUserId, sessionState]);

  const isEditLocked =
    effectiveState.onboarding?.onboardingStatus === 'PENDING_REVIEW';

  const value = useMemo<OnboardingContextValue>(
    () => ({
      onboarding: effectiveState.onboarding,
      profile: effectiveState.profile,
      vehicle: effectiveState.vehicle,
      driverDocuments: effectiveState.driverDocuments,
      vehicleDocuments: effectiveState.vehicleDocuments,
      status: effectiveState.status,
      error: effectiveState.error,
      resourceErrors: effectiveState.resourceErrors,
      isRefreshing: Boolean(activeUserId) && isRefreshing,
      isSubmitting: Boolean(activeUserId) && isSubmitting,
      isEditLocked,
      refreshAll,
      syncAfterMutation,
      submitApplication,
    }),
    [
      effectiveState,
      activeUserId,
      isRefreshing,
      isSubmitting,
      isEditLocked,
      refreshAll,
      syncAfterMutation,
      submitApplication,
    ],
  );

  return (
    <OnboardingContext.Provider value={value}>
      {children}
    </OnboardingContext.Provider>
  );
}

export function useOnboarding(): OnboardingContextValue {
  const ctx = useContext(OnboardingContext);
  if (!ctx) {
    throw new Error('useOnboarding must be used within an OnboardingProvider.');
  }
  return ctx;
}
