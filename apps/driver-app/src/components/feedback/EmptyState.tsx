import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { AppText } from '@/components/ui/AppText';
import { theme } from '@/theme';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export interface EmptyStateProps {
  title: string;
  description?: string;
  iconName?: IconName;
  actionLabel?: string;
  onAction?: () => void;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

export function EmptyState({
  title,
  description,
  iconName = 'folder-open-outline',
  actionLabel,
  onAction,
  testID,
  style,
}: EmptyStateProps) {
  return (
    <View testID={testID} style={[styles.container, style]}>
      <View style={styles.iconCircle}>
        <MaterialCommunityIcons
          name={iconName}
          size={28}
          color={theme.colors.textMuted}
          accessible={false}
        />
      </View>

      <View style={styles.copyBlock}>
        <AppText variant="title" style={styles.centeredText}>
          {title}
        </AppText>
        {description ? (
          <AppText variant="bodySmall" color="muted" style={styles.centeredText}>
            {description}
          </AppText>
        ) : null}
      </View>

      {actionLabel && onAction ? (
        <AppButton title={actionLabel} variant="primary" onPress={onAction} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    paddingVertical: theme.spacing[6],
    paddingHorizontal: theme.spacing[4],
    gap: theme.spacing[3],
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.mutedSurface,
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
