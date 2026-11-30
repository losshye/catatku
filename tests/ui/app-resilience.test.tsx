import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CatatkuDB, seedInitialData } from '../../src/db/database';
import { loadLedgerSnapshot } from '../../src/db/ledger';
import { disableVaultEncryption, enableOrRotateVault, getActiveVaultKey } from '../../src/db/vault';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Blank-screen resilience regressions', () => {
  it('clears active vault session before deleting vault row so live queries do not throw', async () => {
    const db = new CatatkuDB(`vault-disable-race-${Date.now()}-${Math.random()}`);
    await seedInitialData(db);
    await enableOrRotateVault('123456', db);
    expect(getActiveVaultKey(db)).not.toBeNull();

    // Spy on security.delete to verify active session is already cleared when Dexie notifies subscribers
    let keyDuringDelete: CryptoKey | null = null;
    const origDelete = db.security.delete.bind(db.security);
    vi.spyOn(db.security, 'delete').mockImplementation(((key: string) =>
      origDelete(key).then(async (result) => {
        keyDuringDelete = getActiveVaultKey(db);
        // Simulate useLiveQuery firing loadLedgerSnapshot right after security.delete('vault')
        await expect(loadLedgerSnapshot(db)).resolves.toBeDefined();
        return result;
      })) as typeof db.security.delete);

    await disableVaultEncryption(db);
    expect(keyDuringDelete).toBeNull();
    await db.delete();
  }, 30_000);

  it('shows recovery UI instead of hanging blank when startup security check rejects', async () => {
    const securityRepo = await import('../../src/db/security.repo');
    vi.spyOn(securityRepo, 'loadPinRecord').mockRejectedValueOnce(new Error('IndexedDB blocked'));

    const { App } = await import('../../src/App');
    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /muat ulang/i })).toBeInTheDocument();
  });

  it('catches render errors in AppErrorBoundary and recovers on retry', async () => {
    const { AppErrorBoundary } = await import('../../src/components/AppErrorBoundary');
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    let shouldThrow = true;

    function FlakyChild() {
      if (shouldThrow) {
        throw new Error('Transient render crash');
      }
      return <p>Pulih normal</p>;
    }

    render(
      <AppErrorBoundary>
        <FlakyChild />
      </AppErrorBoundary>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(/tampilan mengalami kendala/i);

    shouldThrow = false;
    screen.getByRole('button', { name: /coba lagi/i }).click();

    await waitFor(() => {
      expect(screen.getByText('Pulih normal')).toBeInTheDocument();
    });
    errorSpy.mockRestore();
  });
});
