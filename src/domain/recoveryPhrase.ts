// 256 unique lowercase ASCII words (no modulo bias with 1 random byte per word)
export const RECOVERY_WORDLIST: readonly string[] = [
  'abadi', 'abang', 'abu', 'acara', 'adat', 'adem', 'adil', 'aduk',
  'agama', 'agar', 'agen', 'agung', 'ahli', 'air', 'ajak', 'ajar',
  'akal', 'akar', 'akhir', 'akrab', 'aksi', 'aktif', 'akun', 'alam',
  'alami', 'alang', 'alap', 'alas', 'alat', 'album', 'alir', 'alis',
  'alun', 'alur', 'aman', 'ambil', 'amis', 'ampas', 'ampuh', 'anak',
  'anam', 'andai', 'aneh', 'angin', 'angka', 'anglo', 'angsa', 'anting',
  'anyar', 'apa', 'apel', 'api', 'apik', 'apung', 'arah', 'arang',
  'arca', 'area', 'aren', 'aroma', 'arus', 'asah', 'asal', 'asam',
  'asap', 'asar', 'asli', 'asri', 'asuh', 'atap', 'atas', 'atau',
  'atur', 'aula', 'aulia', 'aur', 'aura', 'awal', 'awan', 'awas',
  'awet', 'ayah', 'ayam', 'ayat', 'ayo', 'azab', 'azan', 'bab',
  'baca', 'badai', 'badan', 'bagai', 'bagan', 'bagi', 'bagus', 'bahan',
  'bahu', 'baik', 'baja', 'bajak', 'baju', 'bakal', 'bakar', 'bakat',
  'bakmi', 'bakso', 'bakti', 'balai', 'balap', 'balas', 'balik', 'balok',
  'balon', 'bambu', 'ban', 'bantu', 'bapak', 'bara', 'barat', 'baris',
  'baru', 'basah', 'basi', 'basis', 'bata', 'batas', 'batik', 'batu',
  'bau', 'bawa', 'bawah', 'bayam', 'bayar', 'bayi', 'bebas', 'bebek',
  'becek', 'beda', 'bedak', 'bedil', 'bekal', 'bekas', 'beku', 'bela',
  'belah', 'belas', 'beli', 'belok', 'belum', 'benah', 'benar', 'benci',
  'benda', 'benih', 'benua', 'beras', 'berat', 'beri', 'berkah', 'bersih',
  'besar', 'besi', 'besok', 'betah', 'betul', 'biar', 'biasa', 'biaya',
  'bibir', 'bibit', 'bicara', 'bidan', 'bidik', 'biji', 'bikin', 'bilah',
  'bilas', 'bilik', 'bina', 'bintang', 'biru', 'bisa', 'bisik', 'bisu',
  'blok', 'bobot', 'bocah', 'bocor', 'bodoh', 'bohong', 'bola', 'boleh',
  'bolu', 'bom', 'bon', 'boneka', 'bongkar', 'boros', 'bosan', 'botak',
  'botol', 'buah', 'buang', 'buat', 'buaya', 'bubar', 'bubuk', 'bubur',
  'budak', 'budi', 'bugar', 'buih', 'bujur', 'buka', 'bukan', 'bukit',
  'bukti', 'buku', 'bulan', 'bulat', 'bulu', 'bumbu', 'bumi', 'buncis',
  'bunda', 'bunga', 'bungkus', 'bunuh', 'bunyi', 'buram', 'buruh', 'buruk',
  'burung', 'busa', 'busuk', 'busur', 'buta', 'butir', 'butuh', 'buyar',
  'cabai', 'cabang', 'cabut', 'cacat', 'cadang', 'cagar', 'cahaya', 'cair',
  'cakap', 'cakrawala', 'calon', 'camar', 'camat', 'campur', 'canda', 'candi',
];

const WORD_SET = new Set(RECOVERY_WORDLIST);

export function normalizeRecoveryPhrase(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function validateRecoveryPhrase(raw: string): boolean {
  const normalized = normalizeRecoveryPhrase(raw);
  if (!normalized) return false;
  const words = normalized.split(' ');
  return words.length === 12 && words.every((w) => WORD_SET.has(w));
}

export function generateRecoveryPhrase(): string {
  const bytes = new Uint8Array(12);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => RECOVERY_WORDLIST[b]).join(' ');
}
