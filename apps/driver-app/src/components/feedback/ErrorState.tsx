import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { AppText } from '@/components/ui/AppText';
import { theme } from '@/theme';
import { semanticVariants } from '@/theme/variants';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export interface ErrorStateProps {
  title?: string;
  description?: string;
  retryLabel?: string;
  onRetry?: () => void;
  iconName?: IconName;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

export function ErrorState({
  title = 'Unable to load content',
  description = 'Please check your connection and try again.',
  retryLabel = 'Try Again',
  onRetry,
  iconName = 'alert-circle-outline',
  testID,
  style,
}: ErrorStateProps) {
  const danger = semanticVariants.danger;

  return (
    <View
      testID={testID}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[
        styles.container,
        {
          backgroundColor: danger.backgroundColor,
          borderColor: danger.borderColor,
        },
        style,
      ]}
    >
      <View style={styles.iconContainer}>
        <MaterialCommunityIcons
          name={iconName}
          size={28}
          color={danger.indicatorColor}
          accessible={false}
        />
      </View>

      <View style={styles.copyBlock}>
        <AppText variant="title" style={[styles.centeredText, { color: danger.textColor }]}>
          {title}
        </AppText>
        <AppText variant="bodySmall" color="muted" style={styles.centeredText}>
          {description}
        </AppText>
      </View>

      {onRetry ? (
        <AppButton
          title={retryLabel}
          variant="outline"
          leadingIcon="refresh"
          onPress={onRetry}
          accessibilityLabel={retryLabel}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: theme.radius.lg,
    paddingVertical: theme.spacing[6],
    paddingHorizontal: theme.spacing[4],
    gap: theme.spacing[3],
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copyBlock: {
    gap: theme.spacing[1],
    alignItems: 'center',
  },
  centeredText: {
    textAlign: 'center',
  },
});
