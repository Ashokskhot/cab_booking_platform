import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { theme } from '@/theme';

import { AppText } from './AppText';

export interface FormFieldProps {
  label?: string;
  required?: boolean;
  helperText?: string;
  error?: string;
  disabled?: boolean;
  labelNativeID?: string;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

export function FormField({
  label,
  required = false,
  helperText,
  error,
  disabled = false,
  labelNativeID,
  style,
  children,
}: FormFieldProps) {
  const hasError = Boolean(error && error.trim().length > 0);

  return (
    <View style={[styles.container, style]}>
      {label ? (
        <View style={styles.labelRow}>
          <AppText
            nativeID={labelNativeID}
            variant="label"
            color={disabled ? 'muted' : 'default'}
          >
            {label}
            {required ? (
              <AppText variant="label" color="danger">
                {' *'}
              </AppText>
            ) : null}
          </AppText>
        </View>
      ) : null}

      {children}

      {hasError ? (
        <AppText
          variant="caption"
          color="danger"
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
        >
          {error}
        </AppText>
      ) : helperText ? (
        <AppText variant="caption" color="muted">
          {helperText}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: theme.spacing[1],
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
