import { fireEvent, render, screen } from '@testing-library/react-native';

import { EmptyState, ErrorState, LoadingState } from '@/components';

describe('Feedback components', () => {
  it('LoadingState renders loading indicator and optional message', async () => {
    await render(<LoadingState message="Loading layout..." testID="loader" />);

    expect(screen.getByTestId('loader').props.accessibilityRole).toBe('progressbar');
    expect(screen.getByText('Loading layout...')).toBeTruthy();
  });

  it('ErrorState renders generic messaging and invokes retry callback', async () => {
    const onRetry = jest.fn();

    await render(
      <ErrorState
        title="Network unavailable"
        description="Reconnect and try again."
        retryLabel="Retry Now"
        onRetry={onRetry}
      />,
    );

    expect(screen.getByText('Network unavailable')).toBeTruthy();
    expect(screen.getByText('Reconnect and try again.')).toBeTruthy();

    await fireEvent.press(screen.getByText('Retry Now'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('EmptyState renders title, description, and optional action', async () => {
    const onAction = jest.fn();

    await render(
      <EmptyState
        title="Nothing to display"
        description="Items will appear here once added."
        actionLabel="Refresh View"
        onAction={onAction}
      />,
    );

    expect(screen.getByText('Nothing to display')).toBeTruthy();
    expect(screen.getByText('Items will appear here once added.')).toBeTruthy();

    await fireEvent.press(screen.getByText('Refresh View'));
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});
