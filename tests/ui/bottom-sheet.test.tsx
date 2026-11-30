import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { BottomSheet } from '../../src/components/BottomSheet';

describe('BottomSheet shell', () => {
  it('closes via Tutup button, backdrop click, and Escape key', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <BottomSheet open={true} title="Uji Sheet" onClose={onClose}>
        <p>Isi modal</p>
      </BottomSheet>,
    );

    expect(screen.getByRole('dialog', { name: 'Uji Sheet' })).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Tutup' }));
    expect(onClose).toHaveBeenCalledTimes(2);

    await user.click(screen.getByRole('dialog', { name: 'Uji Sheet' }));
    expect(onClose).toHaveBeenCalledTimes(3);
  });
});
