import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { BottomSheet } from '../../src/components/BottomSheet';

describe('BottomSheet native <dialog> shell', () => {
  it('renders a native modal dialog with closedby="any" and closes via Tutup button and native close event', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <BottomSheet open={true} title="Uji Sheet" onClose={onClose}>
        <p>Isi modal</p>
      </BottomSheet>,
    );

    const dialog = screen.getByRole('dialog', { name: 'Uji Sheet' });
    expect(dialog.tagName).toBe('DIALOG');
    expect(dialog.getAttribute('closedby')).toBe('any');

    await user.click(screen.getByRole('button', { name: 'Tutup' }));
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent(dialog, new Event('close'));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
