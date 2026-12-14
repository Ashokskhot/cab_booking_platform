import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton, AppCard, AppHeader, AppInput, AppText } from '@/components';
import { useAuth } from '@/features/auth/AuthContext';
import {
  normalizeEmail,
  validateRegisterForm,
  type RegisterFormValues,
  type ValidationErrors,
} from '@/features/auth/validation';
import { theme } from '@/theme';
import { semanticVariants } from '@/theme/variants';
import { ApiClientError } from '@/types/api';

export function RegisterScreen() {
  const router = useRouter();
  const { registerDriver } = useAuth();

  const [values, setValues] = useState<RegisterFormValues>({
    name: '',
    email: '',
    phone: '',
    password: '',
  });
  const [errors, setErrors] = useState<ValidationErrors<RegisterFormValues>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [hidePassword, setHidePassword] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleFieldChange = (field: keyof RegisterFormValues, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (serverError) {
      setServerError(null);
    }
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace('/(auth)/login');
  };

  const handleSubmit = async () => {
    if (isSubmitting) {
      return;
    }

    const validationErrors = validateRegisterForm(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setServerError(null);
    setIsSubmitting(true);

    try {
      await registerDriver({
        name: values.name.trim(),
        email: normalizeEmail(values.email),
        phone: values.phone.trim(),
        password: values.password,
      });

      router.replace({
        pathname: '/(auth)/login',
        params: { registered: '1' },
      });
    } catch (error) {
      if (error instanceof ApiClientError) {
        if (error.fieldErrors.length > 0) {
          setServerError(error.fieldErrors[0] ?? error.message);
        } else {
          setServerError(error.message);
        }
      } else if (error instanceof Error) {
        setServerError(error.message);
      } else {
        setServerError('Unable to complete registration. Please try again.');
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
            <AppHeader
              title="Create Driver Account"
              subtitle="Register as an independent driver"
              showBack
              onBackPress={handleBack}
            />

            <AppCard variant="elevated">
              {serverError ? (
                <View
                  testID="register-error-banner"
                  accessibilityRole="alert"
                  accessibilityLiveRegion="polite"
                  style={[
                    styles.errorBanner,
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
                testID="register-name-input"
                label="Full Name"
                required
                placeholder="John Doe"
                value={values.name}
                onChangeText={(text) => handleFieldChange('name', text)}
                error={errors.name}
                disabled={isSubmitting}
                autoCapitalize="words"
                autoComplete="name"
                returnKeyType="next"
                leadingIcon="account-outline"
              />

              <AppInput
                testID="register-email-input"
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
                testID="register-phone-input"
                label="Phone Number"
                required
                placeholder="9876543210"
                value={values.phone}
                onChangeText={(text) => handleFieldChange('phone', text)}
                error={errors.phone}
                disabled={isSubmitting}
                keyboardType="phone-pad"
                autoComplete="tel"
                returnKeyType="next"
                leadingIcon="phone-outline"
              />

              <AppInput
                testID="register-password-input"
                label="Password"
                required
                placeholder="Create a strong password"
                value={values.password}
                onChangeText={(text) => handleFieldChange('password', text)}
                error={errors.password}
                helperText="Minimum 8 characters."
                disabled={isSubmitting}
                secureTextEntry={hidePassword}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="new-password"
                returnKeyType="done"
                onSubmitEditing={handleSubmit}
                leadingIcon="lock-outline"
                trailingIcon={hidePassword ? 'eye-outline' : 'eye-off-outline'}
                trailingIconLabel={hidePassword ? 'Show password' : 'Hide password'}
                onTrailingIconPress={() => setHidePassword((prev) => !prev)}
              />

              <AppButton
                testID="register-submit-button"
                title={isSubmitting ? 'Creating Account...' : 'Register'}
                variant="primary"
                size="lg"
                fullWidth
                loading={isSubmitting}
                onPress={handleSubmit}
              />
            </AppCard>

            <AppButton
              testID="back-to-login-button"
              title="Already have an account? Sign In"
              variant="ghost"
              fullWidth
              disabled={isSubmitting}
              onPress={() => router.replace('/(auth)/login')}
            />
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
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[4],
    alignItems: 'center',
  },
  container: {
    width: '100%',
    maxWidth: 480,
    gap: theme.spacing[4],
  },
  errorBanner: {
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
});
