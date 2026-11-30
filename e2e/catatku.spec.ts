import { expect, test } from '@playwright/test';

test('Catatku MVP offline-first end-to-end flow', async ({ page, context }) => {
  await page.goto('/');

  // Wait for initial seeded Tunai wallet
  await expect(page.getByText('Total Saldo')).toBeVisible();
  await expect(page.getByRole('button', { name: /Tunai/i })).toBeVisible();

  // 1. Add BCA wallet and edit Tunai initial balance via WalletSheet
  await page.getByRole('button', { name: 'Kelola Dompet' }).click();
  await page.getByLabel('Nama dompet').fill('BCA');
  await page.getByLabel('Jenis dompet').selectOption('bank');
  await page.getByLabel('Saldo awal (Rp)').fill('500000');
  await page.getByRole('button', { name: 'Tambah Dompet' }).click();
  await expect(page.getByText('BCA', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Ubah' }).first().click();
  await page.getByLabel('Saldo awal (Rp)').fill('100000');
  await page.getByRole('button', { name: 'Simpan Perubahan' }).click();
  await page.getByRole('button', { name: 'Tutup' }).click();

  await expect(page.getByRole('heading', { name: 'Rp 600.000' })).toBeVisible();

  // 2. Create monthly budget for Makan (Rp 100.000)
  await page.getByRole('button', { name: 'Anggaran' }).click();
  await page.getByLabel('Batas bulanan (Rp)').fill('100000');
  await page.getByRole('button', { name: 'Simpan Anggaran' }).click();
  await expect(page.getByText('Sisa Rp 100.000')).toBeVisible();

  // 3. Record Rp 85.000 expense in 3 logical steps -> triggers 80%+ warning
  await page.getByRole('button', { name: 'Catat' }).click();
  await page.getByRole('button', { name: '8', exact: true }).click();
  await page.getByRole('button', { name: '5', exact: true }).click();
  await page.getByRole('button', { name: '000', exact: true }).click();
  await page.getByRole('button', { name: /Makan/i }).click();
  await page.getByRole('button', { name: 'Simpan', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('85%');

  // 4. Record transfer Rp 200.000 from BCA -> Tunai (does not count as expense)
  await page.getByRole('button', { name: 'Transfer' }).click();
  await page.getByRole('button', { name: '2', exact: true }).click();
  await page.getByRole('button', { name: '0', exact: true }).click();
  await page.getByRole('button', { name: '0', exact: true }).click();
  await page.getByRole('button', { name: '000', exact: true }).click();
  await page.getByLabel('Dompet asal').selectOption({ label: 'BCA' });
  await page.getByLabel('Dompet tujuan').selectOption({ label: 'Tunai' });
  await page.getByRole('button', { name: 'Simpan', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Transfer Rp 200.000');

  // Wait for service worker to be ready before going offline
  await page.evaluate(async () => {
    if ('serviceWorker' in navigator) {
      await navigator.serviceWorker.ready;
    }
  });

  // 5. Go offline, reload, verify persistence, and record new transaction while offline
  await context.setOffline(true);
  await page.reload();

  await expect(page.getByText('Total Saldo')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Rp 515.000' })).toBeVisible();

  await page.getByRole('button', { name: 'Catat' }).click();
  await page.getByRole('button', { name: '2', exact: true }).click();
  await page.getByRole('button', { name: '0', exact: true }).click();
  await page.getByRole('button', { name: '000', exact: true }).click();
  await page.getByRole('button', { name: /Makan/i }).click();
  await page.getByRole('button', { name: 'Simpan', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('melebihi batas');

  // Verify in History screen & filter
  await page.getByRole('button', { name: 'Riwayat' }).click();
  await expect(page.getByText('-Rp 20.000')).toBeVisible();
  await expect(page.getByText('-Rp 85.000')).toBeVisible();

  await context.setOffline(false);
});
