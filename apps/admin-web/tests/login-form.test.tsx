import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { LoginForm } from '../src/features/auth/components/login-form';

describe('LoginForm', () => {
  it('validates email and required password before submitting', async () => {
    const user = userEvent.setup();
    const onLogin = vi.fn<(_email: string, _password: string) => Promise<void>>();

    render(<LoginForm onLogin={onLogin} />);
    await user.type(screen.getByLabelText('Email address'), 'invalid-email');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('Enter a valid email address.')).toBeVisible();
    expect(screen.getByText('Enter your password.')).toBeVisible();
    expect(onLogin).not.toHaveBeenCalled();
  });

  it('submits valid credentials and disables the button while pending', async () => {
    const user = userEvent.setup();
    let finishLogin!: () => void;
    const onLogin = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finishLogin = resolve;
        }),
    );

    render(<LoginForm onLogin={onLogin} />);
    await user.type(screen.getByLabelText('Email address'), 'admin@example.com');
    await user.type(screen.getByLabelText('Password'), 'secure-password');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(onLogin).toHaveBeenCalledWith('admin@example.com', 'secure-password');
    expect(screen.getByRole('button', { name: 'Signing in…' })).toBeDisabled();
    finishLogin();
    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeEnabled();
  });

  it('toggles password visibility without changing its value', async () => {
    const user = userEvent.setup();
    const onLogin = vi.fn<(_email: string, _password: string) => Promise<void>>();

    render(<LoginForm onLogin={onLogin} />);
    const password = screen.getByLabelText('Password');
    await user.type(password, 'private-password');
    expect(password).toHaveAttribute('type', 'password');

    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password).toHaveAttribute('type', 'text');
    expect(password).toHaveValue('private-password');

    await user.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(password).toHaveAttribute('type', 'password');
  });

  it('shows a safe authentication error', async () => {
    const user = userEvent.setup();
    const onLogin = vi.fn().mockRejectedValue({
      isAxiosError: true,
      response: { status: 401, data: { message: 'Sensitive server detail' } },
    });

    render(<LoginForm onLogin={onLogin} />);
    await user.type(screen.getByLabelText('Email address'), 'admin@example.com');
    await user.type(screen.getByLabelText('Password'), 'incorrect');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Email or password is incorrect.',
    );
    expect(screen.queryByText('Sensitive server detail')).not.toBeInTheDocument();
  });
});
