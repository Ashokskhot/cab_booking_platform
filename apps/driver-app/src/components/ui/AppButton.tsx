import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { theme } from '@/theme';
import {
  buttonVariants,
  touchTargets,
  type AppButtonVariant,
} from '@/theme/variants';

import { AppText } from './AppText';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export interface AppButtonProps {
  title: string;
  onPress?: () => void;
  variant?: AppButtonVariant;
  size?: 'md' | 'lg';
  disabled?: boolean;
  loading?: boolean;
  leadingIcon?: IconName;
  trailingIcon?: IconName;
  fullWidth?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

export function AppButton({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  leadingIcon,
  trailingIcon,
  fullWidth = false,
  accessibilityLabel,
  accessibilityHint,
  testID,
  style,
}: AppButtonProps) {
  const variantStyle = buttonVariants[variant];
  const isDisabled = disabled || loading;

  return (
    <Pressable
      testID={testID}
      onPress={isDisabled ? undefined : onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        size === 'lg' ? styles.sizeLg : styles.sizeMd,
        fullWidth ? styles.fullWidth : null,
        variantStyle.container,
        pressed && !isDisabled ? variantStyle.pressed : null,
        isDisabled ? styles.disabled : null,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          testID={testID ? `${testID}-spinner` : 'app-button-spinner'}
          size="small"
          color={variantStyle.spinnerColor}
        />
      ) : leadingIcon ? (
        <MaterialCommunityIcons
          name={leadingIcon}
          size={18}
          color={variantStyle.textColor}
          accessible={false}
        />
      ) : null}

      <AppText
        variant="label"
        style={{ color: variantStyle.textColor }}
        numberOfLines={1}
      >
        {title}
      </AppText>

      {!loading && trailingIcon ? (
        <MaterialCommunityIcons
          name={trailingIcon}
          size={18}
          color={variantStyle.textColor}
          accessible={false}
        />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: touchTargets.minHeight,
    borderRadius: theme.radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing[2],
    paddingHorizontal: theme.spacing[4],
  },
  sizeMd: {
    paddingVertical: theme.spacing[3],
  },
  sizeLg: {
    minHeight: 52,
    paddingVertical: theme.spacing[3],
    paddingHorizontal: theme.spacing[5],
  },
  fullWidth: {
    width: '100%',
  },
  disabled: {
    opacity: 0.55,
  },
});
