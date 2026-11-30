import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PinLockScreen } from '../../src/components/PinLockScreen';
import { resetPinLockout } from '../../src/db/security.repo';
import { hashPin } from '../../src/domain/pin';

afterEach(async () => {
  cleanup();
  await resetPinLockout();
});

async function enterDigits(digits: string) {
  for (const ch of digits) {
    fireEvent.click(screen.getByRole('button', { name: ch }));
  }
}

describe('F11 — PinLockScreen', () => {
  it('shows an error on wrong PIN and unlocks on correct PIN', async () => {
    const record = await hashPin('246810', 10_000);
    const onUnlocked = vi.fn();

    render(<PinLockScreen record={record} onUnlocked={onUnlocked} onResetComplete={vi.fn()} />);

    await enterDigits('111111');

    await waitFor(
      () => {
        expect(screen.getByRole('alert')).toHaveTextContent(/PIN salah/i);
      },
      { timeout: 5000 },
    );
    expect(onUnlocked).not.toHaveBeenCalled();

    await enterDigits('246810');

    await waitFor(
      () => {
        expect(onUnlocked).toHaveBeenCalledTimes(1);
      },
      { timeout: 5000 },
    );
  });

  it('locks PIN input for 30 seconds after 5 consecutive wrong attempts', async () => {
    const record = await hashPin('246810', 10_000);

    render(<PinLockScreen record={record} onUnlocked={vi.fn()} onResetComplete={vi.fn()} />);

    for (let i = 0; i < 5; i += 1) {
      await enterDigits('111111');
      await waitFor(
        () => {
          expect(screen.getByRole('alert')).toBeInTheDocument();
        },
        { timeout: 5000 },
      );
    }

    await waitFor(
      () => {
        expect(screen.getByRole('alert')).toHaveTextContent(/Coba lagi dalam/i);
      },
      { timeout: 5000 },
    );
    expect(screen.getByRole('button', { name: '1' })).toBeDisabled();
  });
});
