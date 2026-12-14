import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton, AppCard, AppInput, AppText } from '@/components';
import { appInfo } from '@/config/env';
import { useAuth } from '@/features/auth/AuthContext';
import {
  normalizeEmail,
  validateLoginForm,
  type LoginFormValues,
  type ValidationErrors,
} from '@/features/auth/validation';
import { theme } from '@/theme';
import { semanticVariants } from '@/theme/variants';
import { ApiClientError } from '@/types/api';

export function LoginScreen() {
  const router = useRouter();
  const { registered } = useLocalSearchParams<{ registered?: string }>();
  const { login } = useAuth();

  const [values, setValues] = useState<LoginFormValues>({
    email: '',
    password: '',
  });
  const [errors, setErrors] = useState<ValidationErrors<LoginFormValues>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [hidePassword, setHidePassword] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleFieldChange = (field: keyof LoginFormValues, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (serverError) {
      setServerError(null);
    }
  };

  const handleSubmit = async () => {
    if (isSubmitting) {
      return;
    }

    const validationErrors = validateLoginForm(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setServerError(null);
    setIsSubmitting(true);

    try {
      await login({
        email: normalizeEmail(values.email),
        password: values.password,
      });
    } catch (error) {
      if (error instanceof ApiClientError) {
        setServerError(error.message);
      } else if (error instanceof Error) {
        setServerError(error.message);
      } else {
        setServerError('Unable to sign in right now. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.container}>
            <View style={styles.brandHeader}>
              <View style={styles.brandIconTile}>
                <MaterialCommunityIcons
                  name="car-connected"
                  size={28}
                  color={theme.colors.onBrand}
                  accessible={false}
                />
              </View>
              <View style={styles.brandTitleBlock}>
                <AppText variant="caption" color="secondary">
                  DRIVER PLATFORM
                </AppText>
                <AppText variant="heading">{appInfo.name}</AppText>
              </View>
            </View>

            {registered === '1' ? (
              <View
                testID="registration-success-banner"
                accessibilityRole="text"
                style={[
                  styles.banner,
                  {
                    backgroundColor: semanticVariants.success.backgroundColor,
                    borderColor: semanticVariants.success.borderColor,
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name="check-circle-outline"
                  size={20}
                  color={semanticVariants.success.indicatorColor}
                  accessible={false}
                />
                <AppText
                  variant="bodySmall"
                  style={[styles.bannerText, { color: semanticVariants.success.textColor }]}
                >
                  Registration successful. Sign in with your email and password.
                </AppText>
              </View>
            ) : null}

            <AppCard variant="elevated">
              <View style={styles.cardHeader}>
                <AppText variant="title">Driver Sign In</AppText>
                <AppText variant="bodySmall" color="muted">
                  Access your driver account with your registered credentials.
                </AppText>
              </View>

              {serverError ? (
                <View
                  testID="login-error-banner"
                  accessibilityRole="alert"
                  accessibilityLiveRegion="polite"
                  style={[
                    styles.banner,
                    {
                      backgroundColor: semanticVariants.danger.backgroundColor,
                      borderColor: semanticVariants.danger.borderColor,
                    },
                  ]}
                >
                  <MaterialCommunityIcons
                    name="alert-circle-outline"
                    size={20}
                    color={semanticVariants.danger.indicatorColor}
                    accessible={false}
                  />
                  <AppText
                    variant="bodySmall"
                    style={[styles.bannerText, { color: semanticVariants.danger.textColor }]}
                  >
                    {serverError}
                  </AppText>
                </View>
              ) : null}

              <AppInput
                testID="login-email-input"
                label="Email Address"
                required
                placeholder="driver@example.com"
                value={values.email}
                onChangeText={(text) => handleFieldChange('email', text)}
                error={errors.email}
                disabled={isSubmitting}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                returnKeyType="next"
                leadingIcon="email-outline"
              />

              <AppInput
                testID="login-password-input"
                label="Password"
                required
                placeholder="Enter your password"
                value={values.password}
                onChangeText={(text) => handleFieldChange('password', text)}
                error={errors.password}
                disabled={isSubmitting}
                secureTextEntry={hidePassword}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="password"
                returnKeyType="done"
                onSubmitEditing={handleSubmit}
                leadingIcon="lock-outline"
                trailingIcon={hidePassword ? 'eye-outline' : 'eye-off-outline'}
                trailingIconLabel={hidePassword ? 'Show password' : 'Hide password'}
                onTrailingIconPress={() => setHidePassword((prev) => !prev)}
              />

              <AppButton
                testID="login-submit-button"
                title={isSubmitting ? 'Signing In...' : 'Sign In'}
                variant="primary"
                size="lg"
                fullWidth
                loading={isSubmitting}
                onPress={handleSubmit}
              />
            </AppCard>

            <AppCard variant="outlined">
              <View style={styles.registerPrompt}>
                <AppText variant="bodySmall" color="muted">
                  New to {appInfo.name}?
                </AppText>
                <AppButton
                  testID="go-to-register-button"
                  title="Create Driver Account"
                  variant="outline"
                  fullWidth
                  disabled={isSubmitting}
                  onPress={() => router.push('/(auth)/register')}
                />
              </View>
            </AppCard>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[6],
    alignItems: 'center',
  },
  container: {
    width: '100%',
    maxWidth: 480,
    gap: theme.spacing[4],
  },
  brandHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[3],
  },
  brandIconTile: {
    width: 52,
    height: 52,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.brand.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitleBlock: {
    flex: 1,
  },
  cardHeader: {
    gap: theme.spacing[1],
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing[2],
    borderWidth: 1,
    borderRadius: theme.radius.md,
    padding: theme.spacing[3],
  },
  bannerText: {
    flex: 1,
  },
  registerPrompt: {
    gap: theme.spacing[3],
    alignItems: 'center',
  },
});
