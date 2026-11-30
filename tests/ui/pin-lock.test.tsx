import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PinLockScreen } from '../../src/components/PinLockScreen';
import { hashPin } from '../../src/domain/pin';

afterEach(() => {
  cleanup();
});

async function enterDigits(digits: string) {
  for (const ch of digits) {
    fireEvent.click(screen.getByRole('button', { name: ch }));
  }
}

describe('F11 — PinLockScreen', () => {
  it('shows an error on wrong PIN and unlocks on correct PIN', async () => {
    const record = await hashPin('246810');
    const onUnlocked = vi.fn();

    render(<PinLockScreen record={record} onUnlocked={onUnlocked} onResetComplete={vi.fn()} />);

    await enterDigits('111111');

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/PIN salah/i);
    });
    expect(onUnlocked).not.toHaveBeenCalled();

    await enterDigits('246810');

    await waitFor(() => {
      expect(onUnlocked).toHaveBeenCalledTimes(1);
    });
  });
});
