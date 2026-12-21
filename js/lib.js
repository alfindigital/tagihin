// Logika murni Tagihin: tanpa DOM, tanpa penyimpanan. Dites dengan node:test.
// Uang selalu bilangan bulat rupiah. Jumlah (qty) disimpan per seperseribu,
// persen disimpan per sepersepuluhribu (basis poin), supaya tidak ada float.

export const MAX_RUPIAH = 9999999999999; // 9,99 triliun, masih aman untuk Number
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

// ---------- angka ----------

// "Rp 1.250.000" / "1250000" / "1.250.000,00" -> 1250000
export function parseRupiah(str) {
  if (typeof str === 'number') return Number.isFinite(str) ? clampRupiah(Math.round(str)) : 0;
  let s = String(str ?? '').replace(/rp/gi, '').trim();
  s = s.replace(/,\d{1,2}$/, '');
  const digits = s.replace(/\D/g, '');
  if (!digits) return 0;
  if (digits.length > 13) return MAX_RUPIAH;
  return clampRupiah(Number(digits));
}

function clampRupiah(n) {
  if (n < 0) return 0;
  return n > MAX_RUPIAH ? MAX_RUPIAH : n;
}

// 1250000 -> "Rp 1.250.000"
export function formatRupiah(n) {
  const v = Math.round(Number(n) || 0);
  const neg = v < 0;
  const grouped = String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (neg ? '-Rp ' : 'Rp ') + grouped;
}

// "1,5" atau "1.5" -> 1500 (decimals = 3). Kosong atau tidak valid -> null.
export function parseScaled(str, decimals) {
  const s = String(str ?? '').trim().replace(',', '.');
  if (!/^\d*\.?\d*$/.test(s) || s === '' || s === '.') return null;
  const [whole, frac = ''] = s.split('.');
  const fracPadded = (frac + '0'.repeat(decimals)).slice(0, decimals);
  const n = Number(whole || '0') * 10 ** decimals + Number(fracPadded || '0');
  return Number.isSafeInteger(n) ? n : null;
}

// 1500 (3 desimal) -> "1,5"; 2000 -> "2"
export function formatScaled(n, decimals) {
  const v = Math.round(Number(n) || 0);
  const base = 10 ** decimals;
  const whole = Math.floor(v / base);
  let frac = String(v % base).padStart(decimals, '0').replace(/0+$/, '');
  return frac ? `${whole},${frac}` : String(whole);
}

export const parseQty = (s) => parseScaled(s, 3);
export const formatQty = (n) => formatScaled(n, 3);
export const parsePct = (s) => parseScaled(s, 2); // "11" -> 1100
export const formatPct = (n) => formatScaled(n, 2);

// ---------- total ----------

// qtyMilli * harga / 1000, dibulatkan ke atas pada .5. BigInt menghindari overflow.
export function lineTotal(qtyMilli, price) {
  const q = BigInt(Math.max(0, Math.round(Number(qtyMilli) || 0)));
  const p = BigInt(Math.max(0, Math.round(Number(price) || 0)));
  return Number((q * p + 500n) / 1000n);
}

function pctOf(amount, bp) {
  const a = BigInt(Math.max(0, Math.round(Number(amount) || 0)));
  const b = BigInt(Math.max(0, Math.round(Number(bp) || 0)));
  return Number((a * b + 5000n) / 10000n);
}

// inv: { items:[{qty, price}], discountType:'rp'|'pct', discountValue, taxBp }
export function computeTotals(inv) {
  const items = Array.isArray(inv.items) ? inv.items : [];
  const subtotal = items.reduce((s, it) => s + lineTotal(it.qty, it.price), 0);
  let discount = inv.discountType === 'pct' ? pctOf(subtotal, inv.discountValue) : Math.round(Number(inv.discountValue) || 0);
  discount = Math.min(Math.max(discount, 0), subtotal);
  const afterDiscount = subtotal - discount;
  const tax = pctOf(afterDiscount, inv.taxBp);
  return { subtotal, discount, afterDiscount, tax, total: afterDiscount + tax };
}

// ---------- tanggal (string ISO YYYY-MM-DD, tanpa zona waktu) ----------

export function todayISO(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function isISODate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function addDays(iso, n) {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// hari dari a ke b (b - a)
export function daysBetween(a, b) {
  return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
}

export function formatDateID(iso) {
  if (!isISODate(iso)) return '';
  const [y, m, d] = iso.split('-');
  return `${Number(d)} ${BULAN[Number(m) - 1]} ${y}`;
}

// ---------- status ----------

// 'lunas' | 'terlambat' | 'belum'. Jatuh tempo hari ini belum dianggap terlambat.
export function invoiceStatus(inv, today) {
  if (inv.paidDate) return 'lunas';
  if (inv.dueDate && isISODate(inv.dueDate) && inv.dueDate < today) return 'terlambat';
  return 'belum';
}

export const STATUS_LABEL = { lunas: 'Lunas', terlambat: 'Lewat jatuh tempo', belum: 'Belum dibayar' };

// Teks jatuh tempo relatif: "terlambat 3 hari", "hari ini", "5 hari lagi"
export function dueText(inv, today) {
  if (!inv.dueDate || !isISODate(inv.dueDate)) return 'tanpa jatuh tempo';
  const diff = daysBetween(today, inv.dueDate);
  if (diff < 0) return `terlambat ${-diff} hari`;
  if (diff === 0) return 'jatuh tempo hari ini';
  return `${diff} hari lagi`;
}

// Belum lunas, urut jatuh tempo terdekat dulu (yang tanpa jatuh tempo di akhir).
export function dueList(invoices) {
  return invoices
    .filter((i) => !i.paidDate)
    .slice()
    .sort((a, b) => {
      const ad = a.dueDate || '9999-12-31';
      const bd = b.dueDate || '9999-12-31';
      return ad === bd ? String(a.number).localeCompare(String(b.number), 'id', { numeric: true }) : ad < bd ? -1 : 1;
    });
}

// ---------- nomor faktur ----------

// Nomor berikutnya untuk prefix tertentu: angka belakang terbesar + 1, minimal 3 digit.
export function nextInvoiceNumber(prefix, existingNumbers) {
  const p = String(prefix ?? '');
  let max = 0;
  let width = 3;
  for (const num of existingNumbers) {
    const s = String(num ?? '');
    if (!s.startsWith(p)) continue;
    const rest = s.slice(p.length);
    if (!/^\d+$/.test(rest)) continue;
    const n = Number(rest);
    if (n > max) max = n;
    if (rest.length > width) width = rest.length;
  }
  return p + String(max + 1).padStart(width, '0');
}

export function isNumberTaken(number, invoices, exceptId) {
  const n = String(number).trim().toLowerCase();
  return invoices.some((i) => i.id !== exceptId && String(i.number).trim().toLowerCase() === n);
}

// ---------- CSV ----------

// Kutip bila ada koma, kutip, atau baris baru. Awalan = + - @ diberi apostrof
// supaya tidak dibaca sebagai rumus oleh Excel atau Sheets.
export function csvEscape(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return String(value);
  let s = String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

export function toCsv(rows) {
  return rows.map((r) => r.map(csvEscape).join(',')).join('\r\n') + '\r\n';
}

export const CSV_HEADER = [
  'Nomor', 'Tanggal', 'Jatuh tempo', 'Klien', 'Telepon klien', 'Status', 'Tanggal bayar',
  'Subtotal', 'Diskon', 'Pajak', 'Total', 'Rincian', 'Catatan',
];

export function invoicesToCsv(invoices, today) {
  const rows = [CSV_HEADER];
  for (const inv of invoices) {
    const t = computeTotals(inv);
    rows.push([
      inv.number, inv.date, inv.dueDate || '', inv.client?.name || '', inv.client?.phone || '',
      STATUS_LABEL[invoiceStatus(inv, today)], inv.paidDate || '',
      t.subtotal, t.discount, t.tax, t.total,
      inv.items.map((it) => `${it.desc} (${formatQty(it.qty)} x ${it.price})`).join('; '),
      inv.notes || '',
    ]);
  }
  return toCsv(rows);
}

// ---------- WhatsApp ----------

// "0812-0000-0000" / "+62 812 0000 0000" / "812..." -> "628120000000". Terlalu pendek -> "".
export function normalizeWaNumber(phone) {
  let d = String(phone ?? '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('0')) d = '62' + d.slice(1);
  else if (d.startsWith('8')) d = '62' + d;
  return d.length >= 9 && d.length <= 15 ? d : '';
}

export function waLink(phone, text) {
  return `https://wa.me/${normalizeWaNumber(phone)}?text=${encodeURIComponent(text)}`;
}

// kind: 'tagihan' (kirim pertama) atau 'pengingat' (sudah lewat atau hampir jatuh tempo)
export function waMessage(inv, profile, today, kind = 'tagihan') {
  const t = computeTotals(inv);
  const biz = (profile?.name || '').trim();
  const who = (inv.client?.name || '').trim();
  const lines = [];
  lines.push(`Halo${who ? ' ' + who : ''},`);
  if (kind === 'pengingat') {
    lines.push(`mengingatkan tagihan ${inv.number}${biz ? ' dari ' + biz : ''} sebesar ${formatRupiah(t.total)}` +
      (inv.dueDate ? `, jatuh tempo ${formatDateID(inv.dueDate)} (${dueText(inv, today)}).` : '.'));
  } else {
    lines.push(`berikut tagihan${biz ? ' dari ' + biz : ''}.`);
    lines.push('');
    lines.push(`Nomor: ${inv.number}`);
    lines.push(`Tanggal: ${formatDateID(inv.date)}`);
    if (inv.dueDate) lines.push(`Jatuh tempo: ${formatDateID(inv.dueDate)}`);
    lines.push(`Total: ${formatRupiah(t.total)}`);
  }
  lines.push('');
  lines.push('Rincian:');
  for (const it of inv.items) {
    lines.push(`- ${it.desc} (${formatQty(it.qty)} x ${formatRupiah(it.price)})`);
  }
  if (t.discount) lines.push(`Diskon: -${formatRupiah(t.discount)}`);
  if (t.tax) lines.push(`Pajak: ${formatRupiah(t.tax)}`);
  if (profile?.bank && profile.bank.trim()) {
    lines.push('');
    lines.push('Pembayaran ke:');
    lines.push(profile.bank.trim());
  }
  lines.push('');
  lines.push('Terima kasih.');
  return lines.join('\n');
}

// ---------- data ----------

export function emptyState() {
  return {
    profile: { name: '', address: '', phone: '', bank: '', logo: '', prefix: 'INV-', dueDays: 14, notes: '' },
    clients: [],
    invoices: [],
    meta: { lastBackup: '' },
  };
}

export function newId() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') return globalThis.crypto.randomUUID();
  return 'id' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

const str = (v, max = 2000) => (typeof v === 'string' ? v.slice(0, max) : '');
const int = (v, lo, hi, dflt) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(Math.max(n, lo), hi) : dflt;
};

// Membersihkan data dari penyimpanan atau berkas cadangan. Tidak mempercayai bentuknya.
export function normalizeState(raw) {
  const s = emptyState();
  if (!raw || typeof raw !== 'object') return s;
  const p = raw.profile || {};
  s.profile = {
    name: str(p.name, 200), address: str(p.address), phone: str(p.phone, 40), bank: str(p.bank),
    logo: typeof p.logo === 'string' && p.logo.startsWith('data:image/') && p.logo.length < 600000 ? p.logo : '',
    prefix: str(p.prefix, 30) || 'INV-',
    dueDays: int(p.dueDays, 0, 365, 14),
    notes: str(p.notes),
  };
  s.clients = (Array.isArray(raw.clients) ? raw.clients : [])
    .filter((c) => c && typeof c === 'object' && str(c.name, 200).trim())
    .map((c) => ({ id: str(c.id, 80) || newId(), name: str(c.name, 200), phone: str(c.phone, 40), address: str(c.address) }));
  s.invoices = (Array.isArray(raw.invoices) ? raw.invoices : [])
    .filter((i) => i && typeof i === 'object' && str(i.number, 80).trim() && isISODate(i.date))
    .map((i) => ({
      id: str(i.id, 80) || newId(),
      number: str(i.number, 80),
      date: i.date,
      dueDate: isISODate(i.dueDate) ? i.dueDate : '',
      client: {
        name: str(i.client?.name, 200), phone: str(i.client?.phone, 40), address: str(i.client?.address),
      },
      items: (Array.isArray(i.items) ? i.items : []).slice(0, 200).map((it) => ({
        desc: str(it?.desc, 500), qty: int(it?.qty, 0, 1e9, 1000), price: int(it?.price, 0, MAX_RUPIAH, 0),
      })),
      discountType: i.discountType === 'pct' ? 'pct' : 'rp',
      discountValue: int(i.discountValue, 0, MAX_RUPIAH, 0),
      taxBp: int(i.taxBp, 0, 10000, 0),
      notes: str(i.notes),
      paidDate: isISODate(i.paidDate) ? i.paidDate : '',
    }));
  s.meta = { lastBackup: isISODate(raw.meta?.lastBackup) ? raw.meta.lastBackup : '' };
  return s;
}

export function makeBackup(state, now = new Date()) {
  return JSON.stringify({ app: 'tagihin', version: 1, exportedAt: now.toISOString(), data: state }, null, 2);
}

// Mengembalikan state bersih atau melempar Error berbahasa Indonesia.
export function parseBackup(text) {
  let obj;
  try { obj = JSON.parse(text); } catch { throw new Error('Berkas ini bukan JSON yang valid.'); }
  if (!obj || obj.app !== 'tagihin' || !obj.data) throw new Error('Berkas ini bukan cadangan Tagihin.');
  return normalizeState(obj.data);
}

// Salinan faktur: nomor baru, tanggal hari ini, belum lunas, selisih jatuh tempo ikut.
export function duplicateInvoice(inv, number, today) {
  const gap = inv.dueDate && isISODate(inv.dueDate) ? Math.max(0, daysBetween(inv.date, inv.dueDate)) : null;
  return {
    ...inv,
    id: newId(),
    number,
    date: today,
    dueDate: gap === null ? '' : addDays(today, gap),
    paidDate: '',
    client: { ...inv.client },
    items: inv.items.map((it) => ({ ...it })),
  };
}
