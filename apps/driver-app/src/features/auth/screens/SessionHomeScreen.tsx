import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AppButton,
  AppCard,
  AppHeader,
  AppText,
  ErrorState,
  StatusBadge,
} from '@/components';
import { appInfo, getApiUrlConfigStatus } from '@/config/env';
import { useAuth } from '@/features/auth/AuthContext';
import { theme } from '@/theme';
import type { SemanticVariant } from '@/theme/variants';
import { ApiClientError } from '@/types/api';
import type { UserStatus } from '@/types/auth';

function mapUserStatusVariant(status: UserStatus): SemanticVariant {
  switch (status) {
    case 'ACTIVE':
      return 'success';
    case 'PENDING_VERIFICATION':
    case 'PENDING_APPROVAL':
      return 'warning';
    case 'REJECTED':
    case 'SUSPENDED':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function SessionHomeScreen() {
  const { user, logout, refreshCurrentUser } = useAuth();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);

  const apiStatus = getApiUrlConfigStatus();

  const handleRefreshSession = async () => {
    if (isRefreshing || isSigningOut) {
      return;
    }

    setActionError(null);
    setIsRefreshing(true);

    try {
      await refreshCurrentUser();
      setLastCheckedAt(new Date().toLocaleTimeString());
    } catch (error) {
      if (error instanceof ApiClientError) {
        setActionError(error.message);
      } else {
        setActionError('Unable to verify session status right now.');
      }
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleLogout = async () => {
    if (isSigningOut) {
      return;
    }

    setActionError(null);
    setIsSigningOut(true);

    try {
      await logout();
    } finally {
      setIsSigningOut(false);
    }
  };

  if (!user) {
    return null;
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          <AppHeader
            title={appInfo.name}
            subtitle="Authenticated Driver Session"
            rightAction={
              <StatusBadge
                label={user.status}
                variant={mapUserStatusVariant(user.status)}
              />
            }
          />

          <AppCard variant="elevated">
            <AppText variant="title">Account Session</AppText>
            <View style={styles.fieldRow}>
              <AppText variant="caption" color="muted">
                EMAIL
              </AppText>
              <AppText variant="body" testID="session-user-email">
                {user.email}
              </AppText>
            </View>
            <View style={styles.divider} />
            <View style={styles.fieldRow}>
              <AppText variant="caption" color="muted">
                ROLE
              </AppText>
              <AppText variant="body" testID="session-user-role">
                {user.role}
              </AppText>
            </View>
            <View style={styles.divider} />
            <View style={styles.fieldRow}>
              <AppText variant="caption" color="muted">
                ACCOUNT STATUS
              </AppText>
              <StatusBadge
                testID="session-user-status"
                label={user.status}
                variant={mapUserStatusVariant(user.status)}
              />
            </View>
            {lastCheckedAt ? (
              <AppText variant="caption" color="muted">
                Verified with backend at {lastCheckedAt}
              </AppText>
            ) : null}
          </AppCard>

          {actionError ? (
            <ErrorState
              title="Session check failed"
              description={actionError}
              onRetry={handleRefreshSession}
            />
          ) : null}

          <AppCard variant="default">
            <AppText variant="title">Session Controls</AppText>
            <AppText variant="bodySmall" color="muted">
              Refresh pulls the latest account status from the server. Sign out revokes
              all active sessions across devices.
            </AppText>

            <View style={styles.actions}>
              <AppButton
                testID="refresh-session-button"
                title={isRefreshing ? 'Refreshing Session...' : 'Refresh Session'}
                variant="outline"
                leadingIcon="refresh"
                fullWidth
                loading={isRefreshing}
                disabled={isSigningOut}
                onPress={handleRefreshSession}
              />
              <AppButton
                testID="sign-out-button"
                title={isSigningOut ? 'Signing Out...' : 'Sign Out'}
                variant="danger"
                leadingIcon="logout"
                fullWidth
                loading={isSigningOut}
                disabled={isRefreshing}
                onPress={handleLogout}
              />
            </View>
          </AppCard>

          <AppCard variant="outlined">
            <AppText variant="caption" color="muted">
              Backend: {apiStatus.apiUrl ?? 'Not configured'}
            </AppText>
            <AppText variant="caption" color="muted">
              Driver onboarding, vehicle registration, documents, and dispatch features
              will be added in subsequent milestones.
            </AppText>
          </AppCard>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[4],
    alignItems: 'center',
  },
  container: {
    width: '100%',
    maxWidth: 520,
    gap: theme.spacing[4],
  },
  fieldRow: {
    gap: theme.spacing[1],
  },
  divider: {
    height: 1,
    backgroundColor: theme.colors.border,
  },
  actions: {
    gap: theme.spacing[3],
  },
});
