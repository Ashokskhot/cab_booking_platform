import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useId, useState, type ComponentProps } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { theme } from '@/theme';
import { touchTargets } from '@/theme/variants';

import { FormField } from './FormField';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export interface AppInputProps extends Omit<TextInputProps, 'style' | 'editable'> {
  label?: string;
  required?: boolean;
  helperText?: string;
  error?: string;
  disabled?: boolean;
  leadingIcon?: IconName;
  trailingIcon?: IconName;
  onTrailingIconPress?: () => void;
  trailingIconLabel?: string;
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
}

export function AppInput({
  label,
  required = false,
  helperText,
  error,
  disabled = false,
  leadingIcon,
  trailingIcon,
  onTrailingIconPress,
  trailingIconLabel,
  containerStyle,
  inputStyle,
  multiline = false,
  onFocus,
  onBlur,
  accessibilityLabel,
  placeholderTextColor,
  ...rest
}: AppInputProps) {
  const [isFocused, setIsFocused] = useState(false);
  const labelId = useId();
  const hasError = Boolean(error && error.trim().length > 0);

  const borderColor = hasError
    ? theme.colors.destructive
    : isFocused
      ? theme.colors.primary
      : theme.colors.border;

  const iconColor = hasError
    ? theme.colors.destructive
    : isFocused
      ? theme.colors.primary
      : theme.colors.textMuted;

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
      <View
        style={[
          styles.inputWrapper,
          multiline ? styles.multilineWrapper : null,
          { borderColor },
          disabled ? styles.disabledWrapper : null,
        ]}
      >
        {leadingIcon ? (
          <MaterialCommunityIcons
            name={leadingIcon}
            size={20}
            color={iconColor}
            style={styles.leadingIcon}
            accessible={false}
          />
        ) : null}

        <TextInput
          editable={!disabled}
          multiline={multiline}
          accessibilityLabel={accessibilityLabel ?? label}
          accessibilityLabelledBy={label ? labelId : undefined}
          accessibilityState={{ disabled }}
          placeholderTextColor={placeholderTextColor ?? theme.colors.textMuted}
          onFocus={(event) => {
            setIsFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setIsFocused(false);
            onBlur?.(event);
          }}
          style={[
            styles.input,
            multiline ? styles.multilineInput : null,
            disabled ? styles.disabledInput : null,
            inputStyle,
          ]}
          {...rest}
        />

        {trailingIcon ? (
          onTrailingIconPress && !disabled ? (
            <Pressable
              onPress={onTrailingIconPress}
              hitSlop={touchTargets.iconHitSlop}
              accessibilityRole="button"
              accessibilityLabel={trailingIconLabel ?? 'Input action'}
              style={styles.trailingButton}
            >
              <MaterialCommunityIcons
                name={trailingIcon}
                size={20}
                color={iconColor}
                accessible={false}
              />
            </Pressable>
          ) : (
            <MaterialCommunityIcons
              name={trailingIcon}
              size={20}
              color={iconColor}
              style={styles.trailingIcon}
              accessible={false}
            />
          )
        ) : null}
      </View>
    </FormField>
  );
}

const styles = StyleSheet.create({
  inputWrapper: {
    minHeight: touchTargets.minHeight,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderWidth: 1.5,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing[3],
    gap: theme.spacing[2],
  },
  multilineWrapper: {
    minHeight: 96,
    alignItems: 'flex-start',
    paddingVertical: theme.spacing[2],
  },
  disabledWrapper: {
    backgroundColor: theme.colors.mutedSurface,
  },
  input: {
    flex: 1,
    color: theme.colors.text,
    fontFamily: theme.typography.fontFamily.sans,
    fontSize: theme.typography.fontSize.base,
    paddingVertical: theme.spacing[2],
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  multilineInput: {
    minHeight: 76,
    textAlignVertical: 'top',
  },
  disabledInput: {
    color: theme.colors.textMuted,
  },
  leadingIcon: {
    alignSelf: 'center',
  },
  trailingIcon: {
    alignSelf: 'center',
  },
  trailingButton: {
    minWidth: 32,
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
