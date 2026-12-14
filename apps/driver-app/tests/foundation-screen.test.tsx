import { render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { FoundationWelcome } from '@/components/FoundationWelcome';

describe('FoundationWelcome screen', () => {
  it('renders brand identity and Android configuration details', async () => {
    await render(
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 390, height: 844 },
          insets: { top: 24, left: 0, right: 0, bottom: 16 },
        }}
      >
        <FoundationWelcome />
      </SafeAreaProvider>,
    );

    expect(screen.getByText('Cab Booking Driver')).toBeTruthy();
    expect(screen.getByText('com.cabbooking.driver')).toBeTruthy();
    expect(screen.getByText('#188352')).toBeTruthy();
    expect(screen.getByText('#EA7317')).toBeTruthy();
    expect(screen.getByText('#10254A')).toBeTruthy();
  });
});
