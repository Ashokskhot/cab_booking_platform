import { MaterialCommunityIcons } from '@expo/vector-icons';
import DateTimePicker, {
  type DateTimePickerChangeEvent,
} from '@react-native-community/datetimepicker';
import { useId, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { theme } from '@/theme';
import { touchTargets } from '@/theme/variants';

import { AppText } from './AppText';
import { FormField } from './FormField';

const MONTH_ABBREVIATIONS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const ISO_DATE_PREFIX_PATTERN = /^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/;

function parseCalendarParts(
  isoValue: string | null | undefined,
): { year: number; month: number; day: number } | null {
  if (!isoValue) {
    return null;
  }
  const match = ISO_DATE_PREFIX_PATTERN.exec(isoValue.trim());
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const check = new Date(Date.UTC(year, month - 1, day));

  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }

  return { year, month, day };
}

/**
 * Formats a `YYYY-MM-DD` (or ISO timestamp) string into `DD MMM YYYY` without
 * timezone drift across devices/locales.
 */
export function formatIsoToDisplayDate(
  isoValue: string | null | undefined,
): string {
  const parts = parseCalendarParts(isoValue);
  if (!parts) {
    return isoValue?.trim() || 'Not set';
  }

  const dd = String(parts.day).padStart(2, '0');
  const mmm = MONTH_ABBREVIATIONS[parts.month - 1] ?? 'Jan';
  return `${dd} ${mmm} ${parts.year}`;
}

/**
 * Serializes a JS Date using its local calendar fields to `YYYY-MM-DD`.
 */
export function formatDateToIso(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Parses a `YYYY-MM-DD` value into a local-noon Date so timezone shifts cannot
 * move the selected calendar date by a day.
 */
export function parseIsoDateToLocalDate(
  isoValue: string | null | undefined,
): Date | null {
  const parts = parseCalendarParts(isoValue);
  if (!parts) {
    return null;
  }
  return new Date(parts.year, parts.month - 1, parts.day, 12, 0, 0, 0);
}

/**
 * Returns local start-of-tomorrow so native pickers restrict past and same-day
 * expiry selections cleanly.
 */
export function getTomorrowLocalDate(now: Date = new Date()): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
}

export interface AppDatePickerProps {
  label?: string;
  required?: boolean;
  helperText?: string;
  error?: string;
  value: string;
  onChange: (isoDate: string) => void;
  placeholder?: string;
  minimumDate?: Date;
  maximumDate?: Date;
  disabled?: boolean;
  testID?: string;
  pickerTestID?: string;
  accessibilityLabel?: string;
  containerStyle?: StyleProp<ViewStyle>;
}

export function AppDatePicker({
  label,
  required = false,
  helperText,
  error,
  value,
  onChange,
  placeholder = 'Select date',
  minimumDate,
  maximumDate,
  disabled = false,
  testID,
  pickerTestID,
  accessibilityLabel,
  containerStyle,
}: AppDatePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const labelId = useId();

  const hasError = Boolean(error && error.trim().length > 0);
  const parsedValue = useMemo(() => parseIsoDateToLocalDate(value), [value]);
  const hasSelectedValue = parsedValue !== null;

  const pickerInitialDate = useMemo(() => {
    const fallback = minimumDate ?? new Date();
    const candidate = parsedValue ?? fallback;
    if (minimumDate && candidate.getTime() < minimumDate.getTime()) {
      return minimumDate;
    }
    if (maximumDate && candidate.getTime() > maximumDate.getTime()) {
      return maximumDate;
    }
    return candidate;
  }, [parsedValue, minimumDate, maximumDate]);

  const borderColor = hasError
    ? theme.colors.destructive
    : isOpen
      ? theme.colors.primary
      : theme.colors.border;

  const iconColor = hasError
    ? theme.colors.destructive
    : isOpen
      ? theme.colors.primary
      : theme.colors.textMuted;

  const displayText = hasSelectedValue
    ? formatIsoToDisplayDate(value)
    : placeholder;

  const handleOpen = () => {
    if (disabled) {
      return;
    }
    setIsOpen(true);
  };

  const handleValueChange = (
    _event: DateTimePickerChangeEvent,
    selectedDate: Date,
  ) => {
    setIsOpen(false);
    if (Number.isNaN(selectedDate.getTime())) {
      return;
    }
    onChange(formatDateToIso(selectedDate));
  };

  const handleDismiss = () => {
    setIsOpen(false);
  };

  return (
    <FormField
      label={label}
      required={required}
      helperText={helperText}
      error={error}
      disabled={disabled}
      labelNativeID={label ? labelId : undefined}
      style={containerStyle}
    >
      <Pressable
        testID={testID}
        onPress={handleOpen}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label ?? placeholder}
        accessibilityState={{ disabled, expanded: isOpen }}
        style={({ pressed }) => [
          styles.trigger,
          { borderColor },
          disabled ? styles.disabledTrigger : null,
          pressed && !disabled ? styles.pressedTrigger : null,
        ]}
      >
        <MaterialCommunityIcons
          name="calendar-month-outline"
          size={20}
          color={iconColor}
          accessible={false}
        />
        <View style={styles.valueContainer}>
          <AppText
            variant="body"
            color={
              disabled
                ? 'muted'
                : hasSelectedValue
                  ? 'default'
                  : 'muted'
            }
            numberOfLines={1}
          >
            {displayText}
          </AppText>
        </View>
        <MaterialCommunityIcons
          name="chevron-down"
          size={20}
          color={theme.colors.textMuted}
          accessible={false}
        />
      </Pressable>

      {isOpen && !disabled ? (
        <DateTimePicker
          testID={pickerTestID ?? (testID ? `${testID}-native` : 'app-date-picker-native')}
          mode="date"
          display="default"
          value={pickerInitialDate}
          minimumDate={minimumDate}
          maximumDate={maximumDate}
          onValueChange={handleValueChange}
          onDismiss={handleDismiss}
        />
      ) : null}
    </FormField>
  );
}

const styles = StyleSheet.create({
  trigger: {
    minHeight: touchTargets.minHeight,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderWidth: 1.5,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing[3],
    gap: theme.spacing[2],
  },
  disabledTrigger: {
    backgroundColor: theme.colors.mutedSurface,
  },
  pressedTrigger: {
    opacity: 0.85,
  },
  valueContainer: {
    flex: 1,
  },
});
