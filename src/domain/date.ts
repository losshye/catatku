export function toLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function toMonthKey(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    throw new Error(`Format tanggal tidak valid: ${dateStr}`);
  }
  return dateStr.slice(0, 7);
}

export function getPreviousMonthKey(month: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) {
    throw new Error(`Format bulan tidak valid: ${month}`);
  }
  const year = Number(match[1]);
  const m = Number(match[2]);
  if (m === 1) {
    return `${year - 1}-12`;
  }
  return `${year}-${String(m - 1).padStart(2, '0')}`;
}

export function getNextMonthKey(month: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) {
    throw new Error(`Format bulan tidak valid: ${month}`);
  }
  const year = Number(match[1]);
  const m = Number(match[2]);
  if (m === 12) {
    return `${year + 1}-01`;
  }
  return `${year}-${String(m + 1).padStart(2, '0')}`;
}

const BULAN_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function formatMonthLabel(month: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) return month;
  const idx = Number(match[2]) - 1;
  return `${BULAN_ID[idx] ?? match[2]} ${match[1]}`;
}

export function formatDayLabel(dateStr: string, today?: string): string {
  if (today && dateStr === today) {
    return 'Hari ini';
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return dateStr;
  const idx = Number(match[2]) - 1;
  return `${Number(match[3])} ${BULAN_ID[idx] ?? match[2]} ${match[1]}`;
}
