import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { theme } from '@/theme';
import { touchTargets } from '@/theme/variants';

import { AppText } from './AppText';

export interface AppHeaderProps {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  onBackPress?: () => void;
  backLabel?: string;
  rightAction?: ReactNode;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

export function AppHeader({
  title,
  subtitle,
  showBack = false,
  onBackPress,
  backLabel = 'Go back',
  rightAction,
  testID,
  style,
}: AppHeaderProps) {
  const router = useRouter();

  const handleBack = () => {
    if (onBackPress) {
      onBackPress();
      return;
    }
    if (router.canGoBack()) {
      router.back();
    }
  };

  return (
    <View testID={testID} style={[styles.container, style]}>
      <View style={styles.leftRow}>
        {showBack ? (
          <Pressable
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel={backLabel}
            hitSlop={touchTargets.iconHitSlop}
            style={({ pressed }) => [styles.backButton, pressed ? styles.backPressed : null]}
          >
            <MaterialCommunityIcons
              name="arrow-left"
              size={22}
              color={theme.colors.text}
              accessible={false}
            />
          </Pressable>
        ) : null}

        <View style={styles.titleBlock}>
          <AppText variant="title" numberOfLines={1}>
            {title}
          </AppText>
          {subtitle ? (
            <AppText variant="bodySmall" color="muted" numberOfLines={1}>
              {subtitle}
            </AppText>
          ) : null}
        </View>
      </View>

      {rightAction ? <View style={styles.rightSlot}>{rightAction}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    minHeight: touchTargets.headerActionSize,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing[3],
    paddingVertical: theme.spacing[2],
  },
  leftRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[2],
  },
  backButton: {
    width: touchTargets.headerActionSize,
    height: touchTargets.headerActionSize,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backPressed: {
    backgroundColor: theme.colors.mutedSurface,
  },
  titleBlock: {
    flex: 1,
    gap: 2,
  },
  rightSlot: {
    flexShrink: 0,
    alignItems: 'flex-end',
  },
});
