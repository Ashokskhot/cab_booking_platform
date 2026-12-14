import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { theme } from '@/theme';

export interface LoadingStateProps {
  message?: string;
  size?: 'small' | 'large';
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

export function LoadingState({
  message,
  size = 'large',
  testID,
  style,
}: LoadingStateProps) {
  return (
    <View
      testID={testID}
      accessibilityRole="progressbar"
      accessibilityLiveRegion="polite"
      accessibilityLabel={message ?? 'Loading'}
      style={[styles.container, style]}
    >
      <ActivityIndicator size={size} color={theme.colors.primary} />
      {message ? (
        <AppText variant="bodySmall" color="muted" style={styles.message}>
          {message}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing[6],
    paddingHorizontal: theme.spacing[4],
    gap: theme.spacing[3],
  },
  message: {
    textAlign: 'center',
  },
});
