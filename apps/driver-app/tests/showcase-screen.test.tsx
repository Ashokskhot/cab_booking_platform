import { render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { DesignSystemShowcase } from '@/components/DesignSystemShowcase';

jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: jest.fn(),
    canGoBack: () => false,
  }),
}));

describe('DesignSystemShowcase screen', () => {
  it('renders design tokens, interactive component samples, and feedback states', async () => {
    await render(
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 390, height: 844 },
          insets: { top: 24, left: 0, right: 0, bottom: 16 },
        }}
      >
        <DesignSystemShowcase />
      </SafeAreaProvider>,
    );

    expect(screen.getByText('Cab Booking Driver')).toBeTruthy();
    expect(screen.getByText('Native UI Component Kit')).toBeTruthy();
    expect(screen.getByText('Typography Hierarchy')).toBeTruthy();
    expect(screen.getByText('Buttons & States')).toBeTruthy();
    expect(screen.getByText('Inputs & Form Fields')).toBeTruthy();
    expect(screen.getByText('Card Variants & Badges')).toBeTruthy();
    expect(screen.getByText('Feedback States')).toBeTruthy();
  });
});
