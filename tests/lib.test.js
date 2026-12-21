import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/lib.js';

const item = (desc, qty, price) => ({ desc, qty, price });

test('parseRupiah membaca berbagai tulisan', () => {
  assert.equal(L.parseRupiah('Rp 1.250.000'), 1250000);
  assert.equal(L.parseRupiah('1250000'), 1250000);
  assert.equal(L.parseRupiah('1.250.000,00'), 1250000);
  assert.equal(L.parseRupiah(''), 0);
  assert.equal(L.parseRupiah('abc'), 0);
  assert.equal(L.parseRupiah('-500'), 500);
  assert.equal(L.parseRupiah('9'.repeat(20)), L.MAX_RUPIAH);
});

test('formatRupiah memakai titik ribuan', () => {
  assert.equal(L.formatRupiah(1250000), 'Rp 1.250.000');
  assert.equal(L.formatRupiah(0), 'Rp 0');
  assert.equal(L.formatRupiah(999), 'Rp 999');
  assert.equal(L.formatRupiah(1000), 'Rp 1.000');
  assert.equal(L.formatRupiah(-2500), '-Rp 2.500');
});

test('qty dan persen: parse dan format bolak-balik', () => {
  assert.equal(L.parseQty('1,5'), 1500);
  assert.equal(L.parseQty('1.5'), 1500);
  assert.equal(L.parseQty('2'), 2000);
  assert.equal(L.parseQty('0,001'), 1);
  assert.equal(L.parseQty('1,23456'), 1234);
  assert.equal(L.parseQty(''), null);
  assert.equal(L.parseQty('abc'), null);
  assert.equal(L.parseQty('1,2,3'), null);
  assert.equal(L.formatQty(1500), '1,5');
  assert.equal(L.formatQty(2000), '2');
  assert.equal(L.parsePct('11'), 1100);
  assert.equal(L.parsePct('1,5'), 150);
  assert.equal(L.formatPct(1100), '11');
});

test('lineTotal: tanpa galat float', () => {
  assert.equal(L.lineTotal(1000, 1250000), 1250000);
  // 0,1 + 0,2 gaya float: 3 x 0,1 jam @ 33.333 = 9.999,9 -> 10.000
  assert.equal(L.lineTotal(300, 33333), 10000);
  assert.equal(L.lineTotal(1500, 100000), 150000);
  assert.equal(L.lineTotal(1, 500), 1); // 0,5 dibulatkan ke atas
  assert.equal(L.lineTotal(1, 499), 0);
  assert.equal(L.lineTotal(0, 100), 0);
  // besar: tidak overflow
  assert.equal(L.lineTotal(1000000, L.MAX_RUPIAH), L.MAX_RUPIAH * 1000);
});

test('computeTotals: diskon rupiah, diskon persen, pajak', () => {
  const base = { items: [item('a', 2000, 500000), item('b', 1000, 250000)], discountType: 'rp', discountValue: 0, taxBp: 0 };
  assert.deepEqual(L.computeTotals(base), { subtotal: 1250000, discount: 0, afterDiscount: 1250000, tax: 0, total: 1250000 });
  const rp = L.computeTotals({ ...base, discountValue: 50000 });
  assert.equal(rp.total, 1200000);
  const pct = L.computeTotals({ ...base, discountType: 'pct', discountValue: 1000 }); // 10%
  assert.equal(pct.discount, 125000);
  assert.equal(pct.total, 1125000);
  const ppn = L.computeTotals({ ...base, taxBp: 1100 }); // PPN 11%
  assert.equal(ppn.tax, 137500);
  assert.equal(ppn.total, 1387500);
  // pajak dihitung setelah diskon
  const both = L.computeTotals({ ...base, discountValue: 250000, taxBp: 1100 });
  assert.equal(both.afterDiscount, 1000000);
  assert.equal(both.tax, 110000);
  assert.equal(both.total, 1110000);
});

test('computeTotals: diskon tidak melebihi subtotal, pembulatan persen', () => {
  const t = L.computeTotals({ items: [item('a', 1000, 100000)], discountType: 'rp', discountValue: 999999, taxBp: 1100 });
  assert.equal(t.discount, 100000);
  assert.equal(t.total, 0);
  // 12,5% dari 999 = 124,875 -> 125
  const r = L.computeTotals({ items: [item('a', 1000, 999)], discountType: 'pct', discountValue: 1250, taxBp: 0 });
  assert.equal(r.discount, 125);
  assert.equal(L.computeTotals({ items: [] }).total, 0);
  // semua hasil bilangan bulat
  const x = L.computeTotals({ items: [item('a', 333, 7777), item('b', 1700, 1234)], discountType: 'pct', discountValue: 333, taxBp: 1100 });
  for (const v of Object.values(x)) assert.ok(Number.isInteger(v));
});

test('tanggal: addDays, daysBetween, format', () => {
  assert.equal(L.addDays('2026-12-21', 14), '2027-01-04');
  assert.equal(L.addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(L.daysBetween('2026-12-21', '2027-01-04'), 14);
  assert.equal(L.daysBetween('2026-12-21', '2026-12-18'), -3);
  assert.equal(L.formatDateID('2026-12-05'), '5 Des 2026');
  assert.equal(L.formatDateID('bukan'), '');
  assert.equal(L.isISODate('2026-02-30'), false);
  assert.equal(L.isISODate('2026-02-28'), true);
  assert.equal(L.todayISO(new Date(2026, 0, 5)), '2026-01-05');
});

test('status: lunas, terlambat, belum', () => {
  const today = '2026-12-21';
  assert.equal(L.invoiceStatus({ dueDate: '2026-12-20', paidDate: '' }, today), 'terlambat');
  assert.equal(L.invoiceStatus({ dueDate: '2026-12-21', paidDate: '' }, today), 'belum');
  assert.equal(L.invoiceStatus({ dueDate: '2026-12-22', paidDate: '' }, today), 'belum');
  assert.equal(L.invoiceStatus({ dueDate: '2026-12-01', paidDate: '2026-12-10' }, today), 'lunas');
  assert.equal(L.invoiceStatus({ dueDate: '', paidDate: '' }, today), 'belum');
  assert.equal(L.dueText({ dueDate: '2026-12-18' }, today), 'terlambat 3 hari');
  assert.equal(L.dueText({ dueDate: '2026-12-21' }, today), 'jatuh tempo hari ini');
  assert.equal(L.dueText({ dueDate: '2026-12-26' }, today), '5 hari lagi');
  assert.equal(L.dueText({ dueDate: '' }, today), 'tanpa jatuh tempo');
});

test('dueList: hanya belum lunas, urut jatuh tempo', () => {
  const list = L.dueList([
    { number: 'C', dueDate: '2027-01-10', paidDate: '' },
    { number: 'A', dueDate: '2026-12-01', paidDate: '' },
    { number: 'X', dueDate: '2026-11-01', paidDate: '2026-11-05' },
    { number: 'N', dueDate: '', paidDate: '' },
    { number: 'B', dueDate: '2026-12-15', paidDate: '' },
  ]);
  assert.deepEqual(list.map((i) => i.number), ['A', 'B', 'C', 'N']);
});

test('nomor faktur: auto-increment dengan prefix', () => {
  assert.equal(L.nextInvoiceNumber('INV-', []), 'INV-001');
  assert.equal(L.nextInvoiceNumber('INV-', ['INV-001', 'INV-002']), 'INV-003');
  assert.equal(L.nextInvoiceNumber('INV-', ['INV-009']), 'INV-010');
  assert.equal(L.nextInvoiceNumber('INV-', ['INV-099', 'INV-100']), 'INV-101');
  // celah tidak diisi ulang: pakai angka terbesar
  assert.equal(L.nextInvoiceNumber('INV-', ['INV-001', 'INV-007']), 'INV-008');
  // prefix lain tidak ikut dihitung
  assert.equal(L.nextInvoiceNumber('2026/', ['INV-050', '2026/004']), '2026/005');
  // nomor yang diubah manual (bukan angka murni) diabaikan
  assert.equal(L.nextInvoiceNumber('INV-', ['INV-001-revisi', 'INV-002']), 'INV-003');
  // lebar angka ikut yang sudah ada
  assert.equal(L.nextInvoiceNumber('K', ['K0009']), 'K0010');
  assert.equal(L.nextInvoiceNumber('', ['5']), '006');
});

test('isNumberTaken: abaikan faktur yang sedang diubah', () => {
  const inv = [{ id: '1', number: 'INV-001' }, { id: '2', number: 'INV-002' }];
  assert.equal(L.isNumberTaken('inv-001', inv), true);
  assert.equal(L.isNumberTaken('INV-001', inv, '1'), false);
  assert.equal(L.isNumberTaken('INV-003', inv), false);
});

test('csvEscape: koma, kutip, baris baru, rumus', () => {
  assert.equal(L.csvEscape('biasa'), 'biasa');
  assert.equal(L.csvEscape('a,b'), '"a,b"');
  assert.equal(L.csvEscape('dia bilang "ya"'), '"dia bilang ""ya"""');
  assert.equal(L.csvEscape('baris1\nbaris2'), '"baris1\nbaris2"');
  assert.equal(L.csvEscape('=HYPERLINK("x")'), '"\'=HYPERLINK(""x"")"');
  assert.equal(L.csvEscape('+62812'), "'+62812");
  assert.equal(L.csvEscape(1250000), '1250000');
  assert.equal(L.csvEscape(null), '');
  assert.equal(L.csvEscape(''), '');
});

test('invoicesToCsv: header, baris, CRLF', () => {
  const inv = [{
    id: '1', number: 'INV-001', date: '2026-12-01', dueDate: '2026-12-15', paidDate: '',
    client: { name: 'PT Contoh, Tbk', phone: '0812-0000-0000', address: '' },
    items: [item('Desain "logo"', 1000, 500000)],
    discountType: 'rp', discountValue: 0, taxBp: 0, notes: 'Terima kasih',
  }];
  const csv = L.invoicesToCsv(inv, '2026-12-21');
  const lines = csv.split('\r\n');
  assert.equal(lines[0], L.CSV_HEADER.join(','));
  assert.ok(lines[1].startsWith('INV-001,2026-12-01,2026-12-15,"PT Contoh, Tbk",0812-0000-0000,Lewat jatuh tempo,,500000,0,0,500000,'));
  assert.ok(lines[1].includes('"Desain ""logo"" (1 x 500000)"'));
  assert.equal(lines[2], '');
});

test('normalizeWaNumber', () => {
  assert.equal(L.normalizeWaNumber('0812-0000-0000'), '6281200000000');
  assert.equal(L.normalizeWaNumber('+62 812 0000 0000'), '6281200000000');
  assert.equal(L.normalizeWaNumber('812 0000 0000'), '6281200000000');
  assert.equal(L.normalizeWaNumber('6281200000000'), '6281200000000');
  assert.equal(L.normalizeWaNumber('123'), '');
  assert.equal(L.normalizeWaNumber(''), '');
});

const demoInv = {
  id: '1', number: 'INV-001', date: '2026-12-01', dueDate: '2026-12-15', paidDate: '',
  client: { name: 'Budi Contoh', phone: '0812-0000-0000', address: '' },
  items: [item('Desain logo', 1000, 500000), item('Revisi', 1500, 100000)],
  discountType: 'rp', discountValue: 50000, taxBp: 0, notes: '',
};
const profile = { name: 'Studio Contoh', bank: 'BCA 000 000 0000 a.n. Studio Contoh' };

test('waMessage: isi tagihan', () => {
  const m = L.waMessage(demoInv, profile, '2026-12-05');
  assert.ok(m.startsWith('Halo Budi Contoh,\nberikut tagihan dari Studio Contoh.'));
  assert.ok(m.includes('Nomor: INV-001'));
  assert.ok(m.includes('Jatuh tempo: 15 Des 2026'));
  assert.ok(m.includes('Total: Rp 600.000'));
  assert.ok(m.includes('- Revisi (1,5 x Rp 100.000)'));
  assert.ok(m.includes('Diskon: -Rp 50.000'));
  assert.ok(m.includes('BCA 000 000 0000'));
  assert.ok(!m.includes('\u2014'));
});

test('waMessage: pengingat menyebut keterlambatan', () => {
  const m = L.waMessage(demoInv, profile, '2026-12-18', 'pengingat');
  assert.ok(m.includes('mengingatkan tagihan INV-001 dari Studio Contoh sebesar Rp 600.000'));
  assert.ok(m.includes('terlambat 3 hari'));
});

test('waLink: encoding pesan dan nomor', () => {
  const text = 'Halo & "tes"\nRp 1.000 + 50%';
  const url = L.waLink('0812-0000-0000', text);
  assert.ok(url.startsWith('https://wa.me/6281200000000?text='));
  const q = url.split('?text=')[1];
  assert.equal(decodeURIComponent(q), text);
  assert.ok(!/[\s"&+]/.test(q));
  assert.ok(q.includes('%0A'));
  // tanpa nomor: pengguna memilih kontak sendiri
  assert.ok(L.waLink('', 'x').startsWith('https://wa.me/?text='));
});

test('duplicateInvoice: salinan segar', () => {
  const paid = { ...demoInv, paidDate: '2026-12-10' };
  const d = L.duplicateInvoice(paid, 'INV-002', '2027-01-10');
  assert.equal(d.number, 'INV-002');
  assert.equal(d.date, '2027-01-10');
  assert.equal(d.dueDate, '2027-01-24'); // selisih 14 hari ikut
  assert.equal(d.paidDate, '');
  assert.notEqual(d.id, paid.id);
  d.items[0].desc = 'ubah';
  assert.equal(paid.items[0].desc, 'Desain logo');
});

test('backup: bolak-balik dan penolakan data buruk', () => {
  const s = L.emptyState();
  s.profile.name = 'Studio Contoh';
  s.invoices.push({ ...demoInv });
  const back = L.parseBackup(L.makeBackup(s));
  assert.equal(back.profile.name, 'Studio Contoh');
  assert.equal(back.invoices.length, 1);
  assert.deepEqual(L.computeTotals(back.invoices[0]), L.computeTotals(demoInv));
  assert.throws(() => L.parseBackup('bukan json'), /JSON/);
  assert.throws(() => L.parseBackup('{"a":1}'), /bukan cadangan/);
});

test('normalizeState: membuang data rusak dan logo bukan gambar', () => {
  const s = L.normalizeState({
    profile: { name: 5, logo: 'javascript:alert(1)', prefix: '' },
    clients: [null, { name: '' }, { name: 'Ani' }],
    invoices: [{ number: 'X', date: 'salah' }, { number: 'INV-1', date: '2026-01-01', dueDate: 'rusak', items: [{ desc: 'a', qty: -5, price: 'x' }] }],
  });
  assert.equal(s.profile.name, '');
  assert.equal(s.profile.logo, '');
  assert.equal(s.profile.prefix, 'INV-');
  assert.equal(s.clients.length, 1);
  assert.equal(s.invoices.length, 1);
  assert.equal(s.invoices[0].dueDate, '');
  assert.equal(s.invoices[0].items[0].qty, 0);
  assert.equal(s.invoices[0].items[0].price, 0);
});
