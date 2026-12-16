import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, FormField } from '@/components';
import { theme } from '@/theme';
import { touchTargets } from '@/theme/variants';

export interface ChipOption<T extends string> {
  value: T;
  label: string;
}

export interface OptionChipGroupProps<T extends string> {
  label: string;
  required?: boolean;
  helperText?: string;
  error?: string;
  disabled?: boolean;
  options: readonly ChipOption<T>[];
  value: T;
  onChange: (value: T) => void;
  testIDPrefix?: string;
}

export function OptionChipGroup<T extends string>({
  label,
  required = false,
  helperText,
  error,
  disabled = false,
  options,
  value,
  onChange,
  testIDPrefix,
}: OptionChipGroupProps<T>) {
  return (
    <FormField
      label={label}
      required={required}
      helperText={helperText}
      error={error}
      disabled={disabled}
    >
      <View accessibilityRole="radiogroup" style={styles.chipRow}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              testID={
                testIDPrefix ? `${testIDPrefix}-${option.value}` : undefined
              }
              disabled={disabled}
              onPress={disabled ? undefined : () => onChange(option.value)}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ selected, disabled }}
              style={({ pressed }) => [
                styles.chip,
                selected ? styles.chipSelected : styles.chipDefault,
                pressed && !disabled ? styles.chipPressed : null,
                disabled ? styles.chipDisabled : null,
              ]}
            >
              <AppText
                variant="caption"
                color={selected ? 'onBrand' : 'default'}
                weight={selected ? '700' : '500'}
              >
                {option.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </FormField>
  );
}

const styles = StyleSheet.create({
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing[2],
    paddingTop: theme.spacing[1],
  },
  chip: {
    minHeight: touchTargets.minHeight - 8,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2],
    borderRadius: theme.radius.full,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chipDefault: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
  },
  chipSelected: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  chipPressed: {
    opacity: 0.85,
  },
  chipDisabled: {
    opacity: 0.6,
  },
});
