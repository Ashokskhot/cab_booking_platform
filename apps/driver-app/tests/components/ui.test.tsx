import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import {
  AppButton,
  AppCard,
  AppHeader,
  AppInput,
  AppText,
  FormField,
  StatusBadge,
} from '@/components';

const mockBack = jest.fn();
const mockCanGoBack = jest.fn(() => true);

jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: mockBack,
    canGoBack: mockCanGoBack,
  }),
}));

describe('UI components', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCanGoBack.mockReturnValue(true);
  });

  it('AppText renders text and assigns header accessibility role for headings', async () => {
    await render(
      <>
        <AppText variant="heading">Driver Headline</AppText>
        <AppText variant="bodySmall" color="muted">
          Supporting copy
        </AppText>
      </>,
    );

    const heading = screen.getByText('Driver Headline');
    expect(heading.props.accessibilityRole).toBe('header');
    expect(screen.getByText('Supporting copy')).toBeTruthy();
  });

  it('AppButton invokes callback when enabled and ignores presses when disabled or loading', async () => {
    const onPress = jest.fn();

    await render(
      <>
        <AppButton title="Submit" onPress={onPress} />
        <AppButton title="Blocked" disabled onPress={onPress} />
        <AppButton title="Saving" loading onPress={onPress} testID="loading-btn" />
      </>,
    );

    await fireEvent.press(screen.getByText('Submit'));
    expect(onPress).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByText('Blocked'));
    await fireEvent.press(screen.getByText('Saving'));
    expect(onPress).toHaveBeenCalledTimes(1);

    expect(screen.getByTestId('loading-btn-spinner')).toBeTruthy();
    expect(screen.getByTestId('loading-btn').props.accessibilityState).toEqual({
      disabled: true,
      busy: true,
    });
  });

  it('AppInput renders label, placeholder, validation error, and triggers change callback', async () => {
    const onChangeText = jest.fn();

    await render(
      <AppInput
        label="Phone Number"
        placeholder="Enter phone"
        error="Invalid phone format"
        onChangeText={onChangeText}
      />,
    );

    expect(screen.getByText('Phone Number')).toBeTruthy();
    expect(screen.getByText('Invalid phone format')).toBeTruthy();

    await fireEvent.changeText(screen.getByPlaceholderText('Enter phone'), '9876543210');
    expect(onChangeText).toHaveBeenCalledWith('9876543210');
  });

  it('FormField renders helper text and lets error take precedence', async () => {
    const { rerender } = await render(
      <FormField label="Custom Control" helperText="Optional helper">
        <Text>Control body</Text>
      </FormField>,
    );

    expect(screen.getByText('Custom Control')).toBeTruthy();
    expect(screen.getByText('Optional helper')).toBeTruthy();
    expect(screen.getByText('Control body')).toBeTruthy();

    await rerender(
      <FormField
        label="Custom Control"
        helperText="Optional helper"
        error="Field is required"
      >
        <Text>Control body</Text>
      </FormField>,
    );

    expect(screen.getByText('Field is required')).toBeTruthy();
    expect(screen.queryByText('Optional helper')).toBeNull();
  });

  it('AppCard renders children and supports optional press handling', async () => {
    const onPress = jest.fn();

    await render(
      <>
        <AppCard variant="elevated">
          <Text>Static Card</Text>
        </AppCard>
        <AppCard variant="outlined" onPress={onPress}>
          <Text>Interactive Card</Text>
        </AppCard>
      </>,
    );

    expect(screen.getByText('Static Card')).toBeTruthy();
    await fireEvent.press(screen.getByText('Interactive Card'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('AppHeader renders title, subtitle, right action, and handles back navigation', async () => {
    const customBack = jest.fn();

    const { rerender } = await render(
      <AppHeader
        title="Screen Title"
        subtitle="Screen Subtitle"
        showBack
        rightAction={<Text>Done</Text>}
      />,
    );

    expect(screen.getByText('Screen Title')).toBeTruthy();
    expect(screen.getByText('Screen Subtitle')).toBeTruthy();
    expect(screen.getByText('Done')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Go back'));
    expect(mockBack).toHaveBeenCalledTimes(1);

    await rerender(<AppHeader title="Screen Title" showBack onBackPress={customBack} />);
    await fireEvent.press(screen.getByLabelText('Go back'));
    expect(customBack).toHaveBeenCalledTimes(1);
  });

  it('StatusBadge renders semantic status variants cleanly', async () => {
    await render(
      <>
        <StatusBadge label="Approved" variant="success" />
        <StatusBadge label="Pending" variant="warning" />
        <StatusBadge label="Rejected" variant="danger" />
        <StatusBadge label="Updated" variant="info" />
        <StatusBadge label="Draft" variant="neutral" showDot={false} />
      </>,
    );

    expect(screen.getByText('Approved')).toBeTruthy();
    expect(screen.getByText('Pending')).toBeTruthy();
    expect(screen.getByText('Rejected')).toBeTruthy();
    expect(screen.getByText('Updated')).toBeTruthy();
    expect(screen.getByText('Draft')).toBeTruthy();
  });
});
