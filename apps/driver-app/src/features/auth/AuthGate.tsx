import { useRootNavigationState, useRouter, useSegments } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { LoadingState } from '@/components';
import { useAuth } from '@/features/auth/AuthContext';
import { theme } from '@/theme';

export function AuthGate({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const rootNavigationState = useRootNavigationState();

  const firstSegment = segments[0];
  const inAuthGroup = firstSegment === '(auth)';
  const inProtectedGroup = firstSegment === '(protected)';

  const needsRedirectToLogin = status === 'unauthenticated' && !inAuthGroup;
  const needsRedirectToApp = status === 'authenticated' && !inProtectedGroup;

  useEffect(() => {
    if (!rootNavigationState?.key || status === 'hydrating') {
      return;
    }

    if (needsRedirectToLogin) {
      router.replace('/(auth)/login');
    } else if (needsRedirectToApp) {
      router.replace('/');
    }
  }, [
    needsRedirectToApp,
    needsRedirectToLogin,
    rootNavigationState?.key,
    router,
    status,
  ]);

  const showOverlay =
    status === 'hydrating' || needsRedirectToLogin || needsRedirectToApp;

  return (
    <View style={styles.root}>
      {children}
      {showOverlay ? (
        <View style={styles.overlay} testID="auth-loading-overlay">
          <LoadingState
            message={status === 'hydrating' ? 'Restoring session...' : 'Redirecting...'}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: theme.colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
