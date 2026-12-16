import { fireEvent, render, screen } from '@testing-library/react-native';

import {
  AppDatePicker,
  formatDateToIso,
  formatIsoToDisplayDate,
  getTomorrowLocalDate,
  parseIsoDateToLocalDate,
} from '@/components';

interface MockDateTimePickerProps {
  testID?: string;
  mode?: string;
  display?: string;
  value: Date;
  minimumDate?: Date;
  maximumDate?: Date;
  onValueChange?: (
    event: { nativeEvent: { timestamp: number; utcOffset: number } },
    date: Date,
  ) => void;
  onDismiss?: () => void;
}

const mockPickerPropsHistory: MockDateTimePickerProps[] = [];

jest.mock('@react-native-community/datetimepicker', () => {
  const React = jest.requireActual('react') as typeof import('react');
  const { Pressable, Text, View } = jest.requireActual(
    'react-native',
  ) as typeof import('react-native');

  return {
    __esModule: true,
    default: function MockDateTimePicker(props: MockDateTimePickerProps) {
      mockPickerPropsHistory.push(props);
      return React.createElement(
        View,
        { testID: props.testID ?? 'mock-native-date-picker' },
        React.createElement(
          Pressable,
          {
            testID: `${props.testID ?? 'mock-native-date-picker'}-confirm-future`,
            onPress: () => {
              const selected = new Date(2028, 6, 15, 12, 0, 0, 0);
              props.onValueChange?.(
                { nativeEvent: { timestamp: selected.getTime(), utcOffset: 0 } },
                selected,
              );
            },
          },
          React.createElement(Text, null, 'Confirm Future Date'),
        ),
        React.createElement(
          Pressable,
          {
            testID: `${props.testID ?? 'mock-native-date-picker'}-dismiss`,
            onPress: () => {
              props.onDismiss?.();
            },
          },
          React.createElement(Text, null, 'Cancel'),
        ),
      );
    },
  };
});

describe('AppDatePicker & date formatting utilities', () => {
  beforeEach(() => {
    mockPickerPropsHistory.length = 0;
  });

  it('formats YYYY-MM-DD and ISO timestamps as DD MMM YYYY without timezone drift', () => {
    expect(formatIsoToDisplayDate('2029-12-31')).toBe('31 Dec 2029');
    expect(formatIsoToDisplayDate('2027-01-05T00:00:00.000Z')).toBe('05 Jan 2027');
    expect(formatIsoToDisplayDate('')).toBe('Not set');
    expect(formatIsoToDisplayDate(null)).toBe('Not set');

    const localDate = new Date(2028, 6, 15, 0, 5, 0, 0);
    expect(formatDateToIso(localDate)).toBe('2028-07-15');

    const parsed = parseIsoDateToLocalDate('2029-12-31');
    expect(parsed).not.toBeNull();
    expect(formatDateToIso(parsed as Date)).toBe('2029-12-31');
    expect(parseIsoDateToLocalDate('2027-02-30')).toBeNull();
  });

  it('displays placeholder or DD MMM YYYY, enforces minimumDate, emits YYYY-MM-DD on selection, and preserves previous value on cancel', async () => {
    const onChange = jest.fn();
    const minDate = getTomorrowLocalDate(new Date(2026, 11, 15, 10, 0, 0));

    const { rerender } = await render(
      <AppDatePicker
        testID="expiry-trigger"
        pickerTestID="expiry-native"
        label="Expiry Date"
        required
        placeholder="Select expiry date"
        helperText="Future expiry date required"
        value=""
        minimumDate={minDate}
        onChange={onChange}
      />,
    );

    expect(screen.getByText('Select expiry date')).toBeTruthy();
    expect(screen.getByText('Future expiry date required')).toBeTruthy();
    expect(screen.queryByTestId('expiry-native')).toBeNull();

    // Open picker and cancel -> no onChange call.
    await fireEvent.press(screen.getByTestId('expiry-trigger'));
    expect(screen.getByTestId('expiry-native')).toBeTruthy();
    expect(mockPickerPropsHistory[0]?.mode).toBe('date');
    expect(mockPickerPropsHistory[0]?.minimumDate).toEqual(minDate);

    await fireEvent.press(screen.getByTestId('expiry-native-dismiss'));
    expect(screen.queryByTestId('expiry-native')).toBeNull();
    expect(onChange).not.toHaveBeenCalled();

    // Reopen and confirm date -> returns YYYY-MM-DD.
    await fireEvent.press(screen.getByTestId('expiry-trigger'));
    await fireEvent.press(screen.getByTestId('expiry-native-confirm-future'));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('2028-07-15');
    expect(screen.queryByTestId('expiry-native')).toBeNull();

    // Controlled rerender displays DD MMM YYYY while keeping YYYY-MM-DD value unchanged if reopened and dismissed.
    await rerender(
      <AppDatePicker
        testID="expiry-trigger"
        pickerTestID="expiry-native"
        label="Expiry Date"
        required
        placeholder="Select expiry date"
        value="2028-07-15"
        minimumDate={minDate}
        onChange={onChange}
      />,
    );

    expect(screen.getByText('15 Jul 2028')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('expiry-trigger'));
    await fireEvent.press(screen.getByTestId('expiry-native-dismiss'));
    expect(screen.getByText('15 Jul 2028')).toBeTruthy();
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('does not open when disabled and renders validation error message', async () => {
    const onChange = jest.fn();

    await render(
      <AppDatePicker
        testID="locked-expiry-trigger"
        pickerTestID="locked-expiry-native"
        label="Expiry Date"
        value="2029-12-31"
        error="Expiry date is required"
        disabled
        onChange={onChange}
      />,
    );

    expect(screen.getByText('31 Dec 2029')).toBeTruthy();
    expect(screen.getByText('Expiry date is required')).toBeTruthy();
    expect(screen.getByTestId('locked-expiry-trigger').props.accessibilityState).toEqual({
      disabled: true,
      expanded: false,
    });

    await fireEvent.press(screen.getByTestId('locked-expiry-trigger'));
    expect(screen.queryByTestId('locked-expiry-native')).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });
});
