import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import SignupDispatchButton from '../../components/SignupDispatchButton';
import { assertNoDarkModeRemnants } from '../utils/cssTokenVerifier';

describe('SignupDispatchButton', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders in idle state with accessible label and no dark-mode inline remnants', () => {
    const { container } = render(<SignupDispatchButton status="idle" />);
    const btn = screen.getByRole('button', { name: /Create workspace account/i });
    expect(btn).toBeInTheDocument();
    expect(btn).toHaveAttribute('type', 'submit');
    expect(btn).toHaveAttribute('data-vx-state', 'idle');
    expect(btn).not.toBeDisabled();
    assertNoDarkModeRemnants(container);
  });

  it('marks button busy and disables duplicate clicks while pending', () => {
    render(<SignupDispatchButton status="pending" />);
    const btn = screen.getByRole('button', { name: /Create workspace account/i });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute('aria-busy', 'true');
    expect(btn).toHaveAttribute('data-vx-state', 'pending');
    expect(screen.getByRole('status')).toHaveTextContent(/Opening your workspace/i);
  });

  it('transitions to confirmed state and invokes onComplete on success', async () => {
    const onComplete = vi.fn();
    const { rerender } = render(
      <SignupDispatchButton status="pending" onComplete={onComplete} />
    );

    rerender(<SignupDispatchButton status="success" onComplete={onComplete} />);

    await waitFor(() => {
      expect(onComplete).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByRole('status')).toHaveTextContent(/Workspace ready/i);
  });

  it('returns to idle interactive state when status moves to error', () => {
    const { rerender } = render(<SignupDispatchButton status="pending" />);
    rerender(<SignupDispatchButton status="error" />);

    const btn = screen.getByRole('button', { name: /Create workspace account/i });
    expect(btn).not.toBeDisabled();
    expect(btn).toHaveAttribute('data-vx-state', 'idle');
  });
});
