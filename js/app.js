// Antarmuka Tagihin. Semua data di localStorage perangkat ini; tidak ada permintaan jaringan.
import * as L from './lib.js';

const KEY = 'tagihin:v1';
const $ = (sel, root = document) => root.querySelector(sel);
const main = $('#main');

let state = load();
let filter = 'semua';
let query = '';

// ---------- penyimpanan ----------

function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch { /* diblokir */ }
  if (!raw) return L.emptyState();
  try {
    return L.normalizeState(JSON.parse(raw));
  } catch {
    try { localStorage.setItem(KEY + ':rusak', raw); } catch { /* abaikan */ }
    setTimeout(() => toast('Data lama tidak terbaca dan disimpan terpisah. Mulai dari kosong.'), 300);
    return L.emptyState();
  }
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    toast('Gagal menyimpan. Penyimpanan browser penuh atau diblokir. Buat cadangan JSON sekarang.');
    return false;
  }
}

// ---------- util tampilan ----------

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => L.todayISO();
const money = L.formatRupiah;
const numOnly = (n) => L.formatRupiah(n).slice(3);
const totalOf = (inv) => L.computeTotals(inv).total;
const byId = (id) => state.invoices.find((i) => i.id === id);
const nextNumber = () => L.nextInvoiceNumber(state.profile.prefix, state.invoices.map((i) => i.number));

let toastTimer;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 4200);
}

function chip(status) {
  return `<span class="chip chip--${status}">${L.STATUS_LABEL[status]}</span>`;
}

function download(name, text, type) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', '');
    ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    return ok;
  }
}

// ---------- dialog ----------

// onSubmit(formData) mengembalikan nilai hasil, atau false untuk menahan dialog tetap terbuka.
function openDialog(html, onSubmit) {
  const dlg = $('#dlg');
  return new Promise((resolve) => {
    dlg.innerHTML = html;
    const form = $('form', dlg);
    let done = false;
    const finish = (val) => {
      if (done) return;
      done = true;
      if (dlg.open) dlg.close();
      resolve(val);
    };
    dlg.addEventListener('close', () => finish(null), { once: true }); // Escape
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const result = onSubmit ? onSubmit(new FormData(form)) : true;
      if (result === false) return;
      finish(result);
    });
    $('[value="batal"]', dlg).addEventListener('click', () => finish(null));
    dlg.showModal();
    ($('[autofocus]', dlg) || $('input,textarea,select', dlg) || $('button', dlg)).focus();
  });
}

const confirmDialog = (title, text, okLabel, danger = false) => openDialog(
  `<form method="dialog"><h2>${esc(title)}</h2><p>${esc(text)}</p>
   <div class="actions"><button class="btn" value="batal" type="button">Batal</button>
   <button class="btn ${danger ? 'btn--danger' : 'btn--primary'}" type="submit" autofocus>${esc(okLabel)}</button></div></form>`,
  () => true
).then((v) => v === true);

// ---------- router ----------

const TAB_OF = { '': 'tagihan', nota: 'tagihan', edit: 'tagihan', baru: 'tagihan', tempo: 'tempo', klien: 'klien', usaha: 'usaha' };

function route() {
  const hash = location.hash.replace(/^#\/?/, '');
  const [name, arg] = hash.split('/');
  const tab = TAB_OF[name];
  document.querySelectorAll('#tabs a').forEach((a) => {
    if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  switch (name) {
    case '': viewList(); break;
    case 'tempo': viewDue(); break;
    case 'klien': viewClients(); break;
    case 'usaha': viewBusiness(); break;
    case 'baru': viewEdit(null, arg); break;
    case 'edit': viewEdit(arg); break;
    case 'nota': viewNota(arg); break;
    default: viewNotFound();
  }
  updateLateCount();
  document.getElementById('terang').hidden = name !== '' || state.invoices.length > 0;
  window.scrollTo(0, 0);
  main.focus({ preventScroll: true });
}

function updateLateCount() {
  const t = today();
  const n = state.invoices.filter((i) => L.invoiceStatus(i, t) === 'terlambat').length;
  const el = $('#lateCount');
  el.hidden = n === 0;
  el.textContent = String(n);
  el.setAttribute('aria-label', `${n} lewat jatuh tempo`);
}

function viewNotFound() {
  main.innerHTML = `<div class="empty"><h2>Halaman tidak ada</h2><p class="hint">Alamat ini tidak dikenal.</p>
    <div class="actions"><a class="btn btn--primary" href="#/">Ke daftar tagihan</a></div></div>`;
}

// ---------- daftar tagihan ----------

function waHref(inv, kind) {
  return L.waLink(inv.client.phone, L.waMessage(inv, state.profile, today(), kind));
}

function filteredRows(t) {
  const q = query.trim().toLowerCase();
  return state.invoices
    .filter((i) => filter === 'semua' || L.invoiceStatus(i, t) === filter)
    .filter((i) => !q || `${i.number} ${i.client.name}`.toLowerCase().includes(q))
    .sort((a, b) => (a.date === b.date ? b.number.localeCompare(a.number, 'id', { numeric: true }) : a.date < b.date ? 1 : -1));
}

function viewList() {
  const t = today();
  const all = state.invoices;
  if (!all.length) {
    main.innerHTML = `<div class="pagehead"><h1>Tagihan</h1></div>
      <div class="empty"><h2>Belum ada tagihan</h2>
      <p class="hint">Isi dulu data usahamu, lalu buat tagihan pertama. Semua tersimpan di browser ini saja.</p>
      <div class="actions"><a class="btn btn--primary" href="#/baru">Buat tagihan pertama</a>
      <a class="btn" href="#/usaha">Isi data usaha</a>
      <button class="btn" type="button" data-act="demo">Coba dengan data contoh</button></div></div>`;
    return;
  }
  const open = all.filter((i) => !i.paidDate);
  const owed = open.reduce((s, i) => s + totalOf(i), 0);
  const lateN = open.filter((i) => L.invoiceStatus(i, t) === 'terlambat').length;
  const f = (key, label) => `<button type="button" data-filter="${key}" aria-pressed="${filter === key}">${label}</button>`;
  main.innerHTML = `
    <div class="pagehead"><h1>Tagihan</h1><a class="btn btn--primary" href="#/baru">Buat tagihan</a></div>
    <div class="summary">
      <div><strong>${money(owed)}</strong><span>belum masuk (${open.length} tagihan)</span></div>
      <div><strong>${lateN}</strong><span>lewat jatuh tempo</span></div>
    </div>
    <div class="filters" role="group" aria-label="Saring status">
      ${f('semua', 'Semua')}${f('belum', 'Belum dibayar')}${f('terlambat', 'Lewat jatuh tempo')}${f('lunas', 'Lunas')}
    </div>
    <div><label for="q">Cari nomor atau nama klien</label>
      <input id="q" type="search" value="${esc(query)}" autocomplete="off"></div>
    <p class="hint mt" id="listCount"></p>
    <ul class="list" id="list"></ul>`;
  renderRows(t);
}

function renderRows(t) {
  const rows = filteredRows(t);
  $('#listCount').textContent = `${rows.length} dari ${state.invoices.length} tagihan`;
  const ul = $('#list');
  if (!rows.length) { ul.innerHTML = `<li class="empty">Tidak ada tagihan yang cocok.</li>`; return; }
  ul.innerHTML = rows.map((i) => {
    const s = L.invoiceStatus(i, t);
    return `<li class="item ${s === 'terlambat' ? 'item--late' : ''}"><a class="item__link" href="#/nota/${esc(i.id)}">
      <div class="item__main"><div class="item__no">${esc(i.number)}</div>
        <div class="item__sub">${esc(i.client.name || 'Tanpa nama klien')}, ${esc(L.formatDateID(i.date))}</div></div>
      <div class="item__side"><div class="item__total">${money(totalOf(i))}</div>${chip(s)}</div></a></li>`;
  }).join('');
}

// ---------- jatuh tempo ----------

function viewDue() {
  const t = today();
  const list = L.dueList(state.invoices);
  if (!list.length) {
    main.innerHTML = `<div class="pagehead"><h1>Jatuh tempo</h1></div>
      <div class="empty"><h2>Tidak ada yang menunggu</h2>
      <p class="hint">Semua tagihan sudah lunas, atau belum ada tagihan. Tagihan yang belum dibayar akan muncul di sini, urut dari yang paling dekat jatuh tempo.</p>
      <div class="actions"><a class="btn btn--primary" href="#/baru">Buat tagihan</a></div></div>`;
    return;
  }
  const owed = list.reduce((s, i) => s + totalOf(i), 0);
  main.innerHTML = `
    <div class="pagehead"><h1>Jatuh tempo</h1></div>
    <p class="hint">Tagihan belum dibayar, urut dari jatuh tempo terdekat. Tagihin tidak mengirim apa pun sendiri: tombol WhatsApp hanya membuka chat dengan pesan siap kirim, kamu yang menekan kirim.</p>
    <div class="summary"><div><strong>${money(owed)}</strong><span>total belum masuk</span></div>
      <div><strong>${list.length}</strong><span>tagihan menunggu</span></div></div>
    <ul class="list">${list.map((i) => {
      const s = L.invoiceStatus(i, t);
      return `<li class="item ${s === 'terlambat' ? 'item--late' : ''}"><a class="item__link" href="#/nota/${esc(i.id)}">
        <div class="item__main"><div class="item__no">${esc(i.number)}</div>
          <div class="item__sub">${esc(i.client.name || 'Tanpa nama klien')}</div>
          <div class="item__sub">${i.dueDate ? esc(L.formatDateID(i.dueDate)) + ', ' : ''}${esc(L.dueText(i, t))}</div></div>
        <div class="item__side"><div class="item__total">${money(totalOf(i))}</div>${chip(s)}</div></a>
        <div class="item__actions">
          <a class="btn btn--small btn--primary" href="${esc(waHref(i, 'pengingat'))}" target="_blank" rel="noopener">Ingatkan lewat WhatsApp</a>
          <button class="btn btn--small" type="button" data-act="paid" data-id="${esc(i.id)}">Tandai lunas</button>
        </div></li>`;
    }).join('')}</ul>`;
}

// ---------- nota ----------

function notaHtml(inv) {
  const p = state.profile;
  const t = L.computeTotals(inv);
  const s = L.invoiceStatus(inv, today());
  const discLabel = inv.discountType === 'pct' ? `Diskon (${L.formatPct(inv.discountValue)}%)` : 'Diskon';
  return `<article class="nota" id="nota" aria-label="Faktur ${esc(inv.number)}">
    ${s === 'lunas' ? `<div class="stamp">LUNAS<small>${esc(L.formatDateID(inv.paidDate))}</small></div>` : ''}
    <div class="nota__head">
      <div class="nota__biz">
        ${p.logo ? `<img class="nota__logo" src="${esc(p.logo)}" alt="Logo ${esc(p.name)}">` : ''}
        <div><strong>${esc(p.name || 'Nama usaha belum diisi')}</strong>
          ${p.address ? `<div class="pre">${esc(p.address)}</div>` : ''}
          ${p.phone ? `<div>${esc(p.phone)}</div>` : ''}</div>
      </div>
      <div class="nota__meta"><div class="nota__title">FAKTUR</div>
        <dl><dt>Nomor</dt><dd>${esc(inv.number)}</dd><dt>Tanggal</dt><dd>${esc(L.formatDateID(inv.date))}</dd>
        ${inv.dueDate ? `<dt>Jatuh tempo</dt><dd>${esc(L.formatDateID(inv.dueDate))}</dd>` : ''}</dl></div>
    </div>
    <div class="nota__to"><div class="lbl">Ditagihkan kepada</div><strong>${esc(inv.client.name)}</strong>
      ${inv.client.address ? `<div class="pre">${esc(inv.client.address)}</div>` : ''}
      ${inv.client.phone ? `<div>${esc(inv.client.phone)}</div>` : ''}</div>
    <table><thead><tr><th>Deskripsi</th><th class="num">Jml</th><th class="num">Harga</th><th class="num">Jumlah</th></tr></thead><tbody>
      ${inv.items.map((it) => `<tr><td>${esc(it.desc)}</td><td class="num">${L.formatQty(it.qty)}</td><td class="num">${money(it.price)}</td><td class="num">${money(L.lineTotal(it.qty, it.price))}</td></tr>`).join('')}
    </tbody></table>
    <div class="tot">
      <div><span>Subtotal</span><span>${money(t.subtotal)}</span></div>
      ${t.discount ? `<div><span>${discLabel}</span><span>-${money(t.discount)}</span></div>` : ''}
      ${inv.taxBp ? `<div><span>Pajak (${L.formatPct(inv.taxBp)}%)</span><span>${money(t.tax)}</span></div>` : ''}
      <div class="grand"><span>Total</span><span>${money(t.total)}</span></div>
    </div>
    ${p.bank ? `<div class="nota__pay"><div class="lbl">Pembayaran ke</div>${esc(p.bank)}</div>` : ''}
    ${inv.notes ? `<div class="nota__pay"><div class="lbl">Catatan</div>${esc(inv.notes)}</div>` : ''}
    <div class="nota__foot">Dibuat dengan Tagihin</div>
  </article>`;
}

function viewNota(id) {
  const inv = byId(id);
  if (!inv) { viewNotFound(); return; }
  const t = today();
  const s = L.invoiceStatus(inv, t);
  const kind = s === 'terlambat' ? 'pengingat' : 'tagihan';
  main.innerHTML = `
    <div class="pagehead no-print"><h1>${esc(inv.number)}</h1>${chip(s)}</div>
    ${s !== 'lunas' ? `<p class="hint no-print">${esc(L.dueText(inv, t))}</p>` : ''}
    <div class="actions no-print">
      <button class="btn btn--primary" type="button" data-act="print" data-id="${esc(inv.id)}">Cetak atau simpan PDF</button>
      <a class="btn" href="${esc(waHref(inv, kind))}" target="_blank" rel="noopener">Buka WhatsApp</a>
      <button class="btn" type="button" data-act="copy" data-id="${esc(inv.id)}" data-kind="${kind}">Salin pesan</button>
    </div>
    <div class="actions no-print">
      ${s === 'lunas'
        ? `<button class="btn" type="button" data-act="unpaid" data-id="${esc(inv.id)}">Batalkan lunas</button>`
        : `<button class="btn" type="button" data-act="paid" data-id="${esc(inv.id)}">Tandai lunas</button>`}
      <a class="btn" href="#/edit/${esc(inv.id)}">Ubah</a>
      <button class="btn" type="button" data-act="dup" data-id="${esc(inv.id)}">Duplikat</button>
      <button class="btn btn--danger" type="button" data-act="del" data-id="${esc(inv.id)}">Hapus</button>
    </div>
    ${notaHtml(inv)}
    <p class="hint no-print mt">Untuk PDF: pilih Cetak, lalu tujuan "Simpan sebagai PDF" di dialog cetak browser. Ukuran kertas A4.</p>`;
}

// ---------- form tagihan ----------

function rowHtml(it = { desc: '', qty: 1000, price: 0 }) {
  return `<div class="row" data-row>
    <div class="row__desc"><label>Deskripsi</label><input class="r-desc" value="${esc(it.desc)}" placeholder="Contoh: Desain logo" autocomplete="off"></div>
    <div><label>Jumlah</label><input class="r-qty" inputmode="decimal" value="${L.formatQty(it.qty)}" autocomplete="off"></div>
    <div><label>Harga satuan (Rp)</label><input class="r-price" inputmode="numeric" value="${it.price ? numOnly(it.price) : ''}" placeholder="0" autocomplete="off"></div>
    <div class="row__sum"><div><span class="lbl">Jumlah harga</span><output class="r-total">Rp 0</output></div>
      <button class="btn btn--small" type="button" data-act="delrow" aria-label="Hapus baris ini">Hapus baris</button></div>
  </div>`;
}

function viewEdit(id, clientId) {
  const existing = id ? byId(id) : null;
  if (id && !existing) { viewNotFound(); return; }
  const p = state.profile;
  const t = today();
  let inv;
  if (existing) inv = existing;
  else {
    const c = state.clients.find((x) => x.id === clientId);
    inv = {
      id: '', number: nextNumber(), date: t, dueDate: L.addDays(t, p.dueDays),
      client: c ? { name: c.name, phone: c.phone, address: c.address } : { name: '', phone: '', address: '' },
      items: [{ desc: '', qty: 1000, price: 0 }], discountType: 'rp', discountValue: 0, taxBp: 0, notes: p.notes || '', paidDate: '',
    };
  }
  const discVal = inv.discountValue ? (inv.discountType === 'pct' ? L.formatPct(inv.discountValue) : numOnly(inv.discountValue)) : '';
  main.innerHTML = `
    <div class="pagehead"><h1>${existing ? 'Ubah ' + esc(inv.number) : 'Tagihan baru'}</h1></div>
    <div id="errs"></div>
    <form id="f" novalidate class="stack">
      <section class="card"><h2>Klien</h2><div class="stack">
        ${state.clients.length ? `<div><label for="pick">Pilih dari daftar klien <span class="opt">(opsional)</span></label>
          <select id="pick"><option value="">Isi sendiri</option>${state.clients.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select></div>` : ''}
        <div><label for="cname">Nama klien</label><input id="cname" value="${esc(inv.client.name)}" autocomplete="off"></div>
        <div class="grid2">
          <div><label for="cphone">Nomor WhatsApp <span class="opt">(untuk kirim pesan)</span></label><input id="cphone" type="tel" value="${esc(inv.client.phone)}" placeholder="0812-0000-0000" autocomplete="off"></div>
          <div><label for="caddr">Alamat <span class="opt">(opsional)</span></label><textarea id="caddr">${esc(inv.client.address)}</textarea></div>
        </div></div></section>
      <section class="card"><h2>Faktur</h2><div class="grid2">
        <div><label for="num">Nomor faktur</label><input id="num" value="${esc(inv.number)}" autocomplete="off"></div>
        <div class="hint">Awalan nomor diatur di menu Usaha &amp; data.</div>
        <div><label for="date">Tanggal</label><input id="date" type="date" value="${esc(inv.date)}"></div>
        <div><label for="due">Jatuh tempo <span class="opt">(opsional)</span></label><input id="due" type="date" value="${esc(inv.dueDate)}"></div>
      </div></section>
      <section class="card"><h2>Rincian</h2>
        <div class="rows" id="rows">${inv.items.map(rowHtml).join('')}</div>
        <div class="actions"><button class="btn" type="button" data-act="addrow">Tambah baris</button></div>
        <div class="grid2">
          <div><label for="disc">Diskon <span class="opt">(opsional)</span></label>
            <div class="grid-disc"><input id="disc" inputmode="decimal" value="${discVal}" placeholder="0" autocomplete="off">
            <select id="dtype" aria-label="Jenis diskon"><option value="rp" ${inv.discountType === 'rp' ? 'selected' : ''}>Rp</option><option value="pct" ${inv.discountType === 'pct' ? 'selected' : ''}>%</option></select></div></div>
          <div><label for="tax">Pajak, persen <span class="opt">(opsional, contoh 11)</span></label><input id="tax" inputmode="decimal" value="${inv.taxBp ? L.formatPct(inv.taxBp) : ''}" placeholder="0" autocomplete="off"></div>
        </div>
        <div class="totals" id="totals" aria-live="polite"></div></section>
      <section class="card"><h2>Catatan</h2><label for="notes" class="opt">Syarat bayar atau pesan untuk klien (opsional)</label><textarea id="notes">${esc(inv.notes)}</textarea></section>
      <div class="formbar"><a class="btn" href="${existing ? '#/nota/' + esc(inv.id) : '#/'}">Batal</a><button class="btn btn--primary" type="submit">${existing ? 'Simpan perubahan' : 'Simpan tagihan'}</button></div>
    </form>`;
  const form = $('#f');
  const rows = $('#rows');

  const readRow = (r) => ({
    desc: $('.r-desc', r).value.trim(),
    qtyRaw: $('.r-qty', r).value.trim(), qty: L.parseQty($('.r-qty', r).value),
    priceRaw: $('.r-price', r).value.trim(), price: L.parseRupiah($('.r-price', r).value),
  });
  const readDiscount = () => {
    const type = $('#dtype').value;
    const raw = $('#disc').value.trim();
    return { type, value: !raw ? 0 : type === 'pct' ? (L.parsePct(raw) ?? 0) : L.parseRupiah(raw) };
  };
  const draft = () => {
    const d = readDiscount();
    const tax = $('#tax').value.trim();
    return {
      items: [...rows.querySelectorAll('[data-row]')].map(readRow).map((r) => ({ qty: r.qty ?? 0, price: r.price })),
      discountType: d.type, discountValue: d.value, taxBp: tax ? (L.parsePct(tax) ?? 0) : 0,
    };
  };
  const recalc = () => {
    rows.querySelectorAll('[data-row]').forEach((r) => {
      const x = readRow(r);
      $('.r-total', r).textContent = money(L.lineTotal(x.qty ?? 0, x.price));
    });
    const d = draft();
    const t2 = L.computeTotals(d);
    $('#totals').innerHTML = `<div><span>Subtotal</span><span>${money(t2.subtotal)}</span></div>
      ${t2.discount ? `<div><span>Diskon</span><span>-${money(t2.discount)}</span></div>` : ''}
      ${d.taxBp ? `<div><span>Pajak (${L.formatPct(d.taxBp)}%)</span><span>${money(t2.tax)}</span></div>` : ''}
      <div class="grand"><span>Total</span><span>${money(t2.total)}</span></div>`;
  };
  recalc();

  form.addEventListener('input', recalc);
  form.addEventListener('change', (e) => {
    if (e.target.id === 'pick') {
      const c = state.clients.find((x) => x.id === e.target.value);
      if (c) { $('#cname').value = c.name; $('#cphone').value = c.phone; $('#caddr').value = c.address; }
    }
    if (e.target.id === 'dtype') recalc();
  });
  form.addEventListener('focusout', (e) => {
    const rupiahField = e.target.classList.contains('r-price') || (e.target.id === 'disc' && $('#dtype').value === 'rp');
    if (rupiahField) { const v = L.parseRupiah(e.target.value); e.target.value = v ? numOnly(v) : ''; }
  });
  form.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    if (b.dataset.act === 'addrow') {
      rows.insertAdjacentHTML('beforeend', rowHtml());
      $('.r-desc', rows.lastElementChild).focus();
      recalc();
    }
    if (b.dataset.act === 'delrow') {
      if (rows.children.length > 1) { b.closest('[data-row]').remove(); recalc(); }
      else toast('Minimal satu baris. Kosongkan isinya kalau tidak dipakai.');
    }
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const errs = [];
    const bad = [];
    const need = (cond, msg, el) => { if (!cond) { errs.push(msg); bad.push(el); } };
    const name = $('#cname').value.trim();
    const number = $('#num').value.trim();
    const date = $('#date').value;
    const due = $('#due').value;
    need(name, 'Nama klien belum diisi.', $('#cname'));
    need(number, 'Nomor faktur belum diisi.', $('#num'));
    need(!number || !L.isNumberTaken(number, state.invoices, existing?.id), `Nomor ${number} sudah dipakai tagihan lain.`, $('#num'));
    need(L.isISODate(date), 'Tanggal belum diisi.', $('#date'));
    need(!due || !L.isISODate(date) || due >= date, 'Jatuh tempo tidak boleh sebelum tanggal faktur.', $('#due'));
    const items = [];
    rows.querySelectorAll('[data-row]').forEach((r, n) => {
      const x = readRow(r);
      if (!x.desc && !x.price) return; // baris kosong diabaikan
      need(x.desc, `Baris ${n + 1}: deskripsi belum diisi.`, $('.r-desc', r));
      need(x.qty !== null && x.qty > 0, `Baris ${n + 1}: jumlah harus lebih dari 0.`, $('.r-qty', r));
      items.push({ desc: x.desc, qty: x.qty ?? 0, price: x.price });
    });
    need(items.length > 0, 'Isi minimal satu baris rincian.', $('.r-desc', rows));
    const taxRaw = $('#tax').value.trim();
    need(!taxRaw || (L.parsePct(taxRaw) !== null && L.parsePct(taxRaw) <= 10000), 'Pajak harus berupa persen, contoh 11.', $('#tax'));
    const dRaw = $('#disc').value.trim();
    need(!dRaw || $('#dtype').value === 'rp' || (L.parsePct(dRaw) !== null && L.parsePct(dRaw) <= 10000), 'Diskon persen harus antara 0 dan 100.', $('#disc'));
    form.querySelectorAll('.field-err').forEach((n) => n.classList.remove('field-err'));
    if (errs.length) {
      bad.forEach((el) => el.classList.add('field-err'));
      $('#errs').innerHTML = `<div class="error-box" role="alert" tabindex="-1" id="errbox"><strong>Belum bisa disimpan:</strong><ul>${errs.map((m) => `<li>${esc(m)}</li>`).join('')}</ul></div>`;
      $('#errbox').focus();
      return;
    }
    const d = readDiscount();
    const saved = {
      id: existing ? existing.id : L.newId(), number, date, dueDate: due,
      client: { name, phone: $('#cphone').value.trim(), address: $('#caddr').value.trim() },
      items, discountType: d.type, discountValue: d.value, taxBp: taxRaw ? L.parsePct(taxRaw) : 0,
      notes: $('#notes').value.trim(), paidDate: existing ? existing.paidDate : '',
    };
    if (existing) state.invoices[state.invoices.indexOf(existing)] = saved;
    else state.invoices.push(saved);
    if (!state.clients.some((c) => c.name.trim().toLowerCase() === name.toLowerCase())) {
      state.clients.push({ id: L.newId(), name, phone: saved.client.phone, address: saved.client.address });
    }
    if (save()) { toast('Tagihan tersimpan.'); location.hash = '#/nota/' + saved.id; }
  });
}

// ---------- klien ----------

function viewClients() {
  const list = state.clients.slice().sort((a, b) => a.name.localeCompare(b.name, 'id'));
  main.innerHTML = `<div class="pagehead"><h1>Klien</h1><button class="btn btn--primary" type="button" data-act="addclient">Tambah klien</button></div>
    ${list.length ? `<ul class="list">${list.map((c) => {
      const n = state.invoices.filter((i) => i.client.name.trim().toLowerCase() === c.name.trim().toLowerCase()).length;
      return `<li class="item"><div class="item__main"><div class="item__no">${esc(c.name)}</div>
        <div class="item__sub">${esc(c.phone || 'Tanpa nomor')}${c.address ? ', ' + esc(c.address.split('\n')[0]) : ''}</div>
        <div class="item__sub">${n} tagihan</div></div>
        <div class="item__actions"><a class="btn btn--small btn--primary" href="#/baru/${esc(c.id)}">Buat tagihan</a>
        <button class="btn btn--small" type="button" data-act="editclient" data-id="${esc(c.id)}">Ubah</button>
        <button class="btn btn--small btn--danger" type="button" data-act="delclient" data-id="${esc(c.id)}">Hapus</button></div></li>`;
    }).join('')}</ul>
    <p class="hint mt">Menghapus klien tidak mengubah tagihan yang sudah dibuat.</p>`
    : `<div class="empty"><h2>Belum ada klien</h2><p class="hint">Klien baru otomatis masuk sini saat kamu menyimpan tagihan. Bisa juga ditambah langsung.</p></div>`}`;
}

async function clientDialog(c) {
  const res = await openDialog(`<form method="dialog"><h2>${c ? 'Ubah klien' : 'Klien baru'}</h2><div class="stack">
    <div><label for="dn">Nama</label><input id="dn" name="name" value="${esc(c?.name)}" autocomplete="off" autofocus></div>
    <div><label for="dp">Nomor WhatsApp</label><input id="dp" name="phone" type="tel" value="${esc(c?.phone)}" placeholder="0812-0000-0000" autocomplete="off"></div>
    <div><label for="da">Alamat</label><textarea id="da" name="address">${esc(c?.address)}</textarea></div>
    <p class="field-msg" id="dmsg" role="alert"></p></div>
    <div class="actions"><button class="btn" value="batal" type="button">Batal</button><button class="btn btn--primary" type="submit">Simpan</button></div></form>`,
  (fd) => {
    const name = String(fd.get('name')).trim();
    if (!name) { $('#dmsg').textContent = 'Nama klien belum diisi.'; $('#dn').focus(); return false; }
    return { name, phone: String(fd.get('phone')).trim(), address: String(fd.get('address')).trim() };
  });
  if (!res) return;
  if (c) Object.assign(c, res); else state.clients.push({ id: L.newId(), ...res });
  if (save()) { toast('Klien tersimpan.'); viewClients(); }
}

// ---------- usaha, ekspor, cadangan ----------

function viewBusiness() {
  const p = state.profile;
  const last = state.meta.lastBackup;
  main.innerHTML = `<div class="pagehead"><h1>Usaha &amp; data</h1></div>
    <form id="pf" class="stack" novalidate>
      <section class="card"><h2>Data usaha</h2><div class="stack">
        <div><label for="bn">Nama usaha atau namamu</label><input id="bn" value="${esc(p.name)}" autocomplete="off"></div>
        <div><label for="ba">Alamat <span class="opt">(opsional)</span></label><textarea id="ba">${esc(p.address)}</textarea></div>
        <div><label for="bp">Telepon <span class="opt">(opsional)</span></label><input id="bp" type="tel" value="${esc(p.phone)}" placeholder="0812-0000-0000" autocomplete="off"></div>
        <div><label for="bb">Rekening pembayaran</label><textarea id="bb" placeholder="Contoh: Bank Contoh 000-000-0000 a.n. Nama Kamu">${esc(p.bank)}</textarea></div>
        <div><span class="lbl">Logo <span class="opt">(opsional, tersimpan di perangkat ini)</span></span>
          ${p.logo ? `<img class="logo-prev" src="${esc(p.logo)}" alt="Logo saat ini"><button class="btn btn--small" type="button" data-act="rmlogo">Hapus logo</button>` : ''}
          <label for="bl" class="opt mts">Pilih gambar</label><input id="bl" type="file" accept="image/png,image/jpeg,image/webp"></div>
      </div></section>
      <section class="card"><h2>Pengaturan faktur</h2><div class="grid2">
        <div><label for="bx">Awalan nomor faktur</label><input id="bx" value="${esc(p.prefix)}" autocomplete="off"><p class="hint">Nomor berikutnya: <strong id="bxnext"></strong></p></div>
        <div><label for="bd">Jatuh tempo otomatis (hari)</label><input id="bd" inputmode="numeric" value="${p.dueDays}" autocomplete="off"></div>
        <div class="span2"><label for="bt">Catatan bawaan di faktur <span class="opt">(opsional)</span></label><textarea id="bt" placeholder="Contoh: Pembayaran paling lambat pada tanggal jatuh tempo.">${esc(p.notes)}</textarea></div>
      </div></section>
      <div class="actions"><button class="btn btn--primary" type="submit">Simpan data usaha</button></div>
    </form>
    <section class="card"><h2>Ekspor dan cadangan</h2>
      <p class="hint">Datamu hanya ada di browser ini. Kalau data browser dihapus atau kamu ganti perangkat, semuanya hilang. Buat cadangan JSON secara berkala.</p>
      <p class="hint">${last ? 'Cadangan terakhir: ' + esc(L.formatDateID(last)) + '.' : 'Belum pernah dicadangkan.'}</p>
      <div class="actions">
        <button class="btn btn--primary" type="button" data-act="backup">Unduh cadangan (JSON)</button>
        <button class="btn" type="button" data-act="csv">Ekspor semua faktur (CSV)</button>
      </div>
      <div><label for="restore">Pulihkan dari cadangan JSON</label><input id="restore" type="file" accept="application/json,.json"></div>
      <p class="hint mts">File CSV memakai koma sebagai pemisah dan UTF-8. Di Excel versi Indonesia, buka lewat Data, Dari Teks/CSV. Google Sheets langsung bisa.</p>
    </section>
    <section class="card"><h2>Tentang</h2><p class="hint">Tagihin gratis dan sumber terbuka (MIT). Tidak ada akun, server, atau pelacak. Tagihin tidak mengirim apa pun otomatis: WhatsApp hanya dibuka dengan pesan siap kirim, kamu yang menekan kirim.</p></section>`;
  const nextHint = () => { $('#bxnext').textContent = L.nextInvoiceNumber($('#bx').value, state.invoices.map((i) => i.number)); };
  nextHint();
  $('#bx').addEventListener('input', nextHint);
  $('#pf').addEventListener('submit', async (e) => {
    e.preventDefault();
    const days = L.parseRupiah($('#bd').value);
    const next = {
      ...state.profile,
      name: $('#bn').value.trim(), address: $('#ba').value.trim(), phone: $('#bp').value.trim(), bank: $('#bb').value.trim(),
      prefix: $('#bx').value.trim() || 'INV-', dueDays: Math.min(days, 365), notes: $('#bt').value.trim(),
    };
    const file = $('#bl').files[0];
    if (file) {
      try { next.logo = await resizeLogo(file); } catch { toast('Gambar logo tidak bisa dibaca. Coba file PNG atau JPG lain.'); return; }
    }
    state.profile = next;
    if (save()) { toast('Data usaha tersimpan.'); viewBusiness(); }
  });
  $('#restore').addEventListener('change', onRestore);
}

function resizeLogo(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const max = 320;
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * k));
      c.height = Math.max(1, Math.round(img.height * k));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      let out = c.toDataURL('image/png');
      if (out.length > 300000) out = c.toDataURL('image/jpeg', 0.85);
      resolve(out);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('gambar')); };
    img.src = url;
  });
}

async function onRestore(e) {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  let next;
  try { next = L.parseBackup(await file.text()); } catch (err) { toast(err.message); return; }
  const ok = await confirmDialog('Pulihkan cadangan?',
    `Data sekarang (${state.invoices.length} faktur, ${state.clients.length} klien) akan diganti isi berkas (${next.invoices.length} faktur, ${next.clients.length} klien). Ini tidak bisa dibatalkan.`,
    'Ganti dengan cadangan', true);
  if (!ok) return;
  state = next;
  if (save()) { toast('Cadangan dipulihkan.'); viewBusiness(); updateLateCount(); }
}

// ---------- data contoh (fiktif) ----------

function loadDemo() {
  const t = today();
  if (!state.profile.name) {
    state.profile = { ...state.profile, name: 'Studio Contoh', address: 'Jl. Contoh No. 1\nKota Contoh', phone: '0812-0000-0000', bank: 'Bank Contoh 000-000-0000 a.n. Studio Contoh' };
  }
  const mk = (who, phone, dayOffset, dueOffset, items, paid) => ({
    id: L.newId(), number: nextNumber(),
    date: L.addDays(t, dayOffset), dueDate: L.addDays(t, dueOffset),
    client: { name: who, phone, address: '' }, items, discountType: 'rp', discountValue: 0, taxBp: 0,
    notes: 'Data contoh, bukan tagihan sungguhan.', paidDate: paid ? L.addDays(t, dueOffset - 3) : '',
  });
  state.invoices.push(mk('Warung Contoh', '0812-0000-0001', -40, -26, [{ desc: 'Desain menu', qty: 1000, price: 750000 }], true));
  state.invoices.push(mk('CV Maju Contoh', '0812-0000-0002', -20, -6, [{ desc: 'Foto produk', qty: 12000, price: 45000 }, { desc: 'Editing', qty: 2500, price: 120000 }], false));
  state.invoices.push(mk('Warung Contoh', '0812-0000-0001', -2, 12, [{ desc: 'Spanduk', qty: 2000, price: 185000 }], false));
  for (const [name, phone] of [['Warung Contoh', '0812-0000-0001'], ['CV Maju Contoh', '0812-0000-0002']]) {
    if (!state.clients.some((c) => c.name === name)) state.clients.push({ id: L.newId(), name, phone, address: '' });
  }
  if (save()) { toast('Data contoh ditambahkan. Semua fiktif, boleh dihapus.'); route(); }
}

// ---------- aksi ----------

document.addEventListener('click', async (e) => {
  const f = e.target.closest('[data-filter]');
  if (f) { filter = f.dataset.filter; viewList(); return; }
  const b = e.target.closest('[data-act]');
  if (!b || b.closest('#f')) return;
  const id = b.dataset.id;
  const inv = id ? byId(id) : null;
  switch (b.dataset.act) {
    case 'print': {
      const old = document.title;
      if (inv) document.title = 'Faktur ' + inv.number;
      window.addEventListener('afterprint', () => { document.title = old; }, { once: true });
      window.print();
      break;
    }
    case 'copy': {
      if (!inv) break;
      const ok = await copyText(L.waMessage(inv, state.profile, today(), b.dataset.kind));
      toast(ok ? 'Pesan disalin. Tempel di WhatsApp.' : 'Tidak bisa menyalin otomatis. Pakai tombol Buka WhatsApp.');
      break;
    }
    case 'paid': {
      if (!inv) break;
      const date = await openDialog(`<form method="dialog"><h2>Tandai lunas</h2><p>${esc(inv.number)} atas nama ${esc(inv.client.name)}, ${money(totalOf(inv))}.</p>
        <div><label for="pd">Tanggal dibayar</label><input id="pd" name="d" type="date" value="${today()}" autofocus></div><p class="field-msg" id="pmsg" role="alert"></p>
        <div class="actions"><button class="btn" value="batal" type="button">Batal</button><button class="btn btn--primary" type="submit">Simpan</button></div></form>`,
      (fd) => { const d = String(fd.get('d')); if (!L.isISODate(d)) { $('#pmsg').textContent = 'Tanggal belum diisi.'; return false; } return d; });
      if (date) { inv.paidDate = date; if (save()) { toast('Ditandai lunas.'); route(); } }
      break;
    }
    case 'unpaid': {
      if (inv && await confirmDialog('Batalkan lunas?', `${inv.number} akan kembali jadi belum dibayar.`, 'Batalkan lunas')) {
        inv.paidDate = ''; if (save()) { toast('Status dikembalikan.'); route(); }
      }
      break;
    }
    case 'dup': {
      if (!inv) break;
      const copy = L.duplicateInvoice(inv, nextNumber(), today());
      state.invoices.push(copy);
      if (save()) { toast(`Salinan dibuat sebagai ${copy.number}. Periksa lalu simpan.`); location.hash = '#/edit/' + copy.id; }
      break;
    }
    case 'del': {
      if (inv && await confirmDialog('Hapus tagihan?', `${inv.number} dihapus permanen dari perangkat ini. Buat cadangan dulu kalau ragu.`, 'Hapus', true)) {
        state.invoices = state.invoices.filter((i) => i.id !== inv.id);
        if (save()) { toast('Tagihan dihapus.'); location.hash = '#/'; }
      }
      break;
    }
    case 'addclient': clientDialog(null); break;
    case 'editclient': clientDialog(state.clients.find((c) => c.id === id)); break;
    case 'delclient': {
      const c = state.clients.find((x) => x.id === id);
      if (c && await confirmDialog('Hapus klien?', `${c.name} dihapus dari daftar klien. Tagihan lama tetap ada.`, 'Hapus', true)) {
        state.clients = state.clients.filter((x) => x.id !== id);
        if (save()) { toast('Klien dihapus.'); viewClients(); }
      }
      break;
    }
    case 'rmlogo': state.profile.logo = ''; if (save()) viewBusiness(); break;
    case 'backup': {
      state.meta.lastBackup = today();
      if (save()) {
        download(`tagihin-cadangan-${today()}.json`, L.makeBackup(state), 'application/json');
        toast('Cadangan diunduh. Simpan di tempat aman.');
        viewBusiness();
      }
      break;
    }
    case 'csv': {
      if (!state.invoices.length) { toast('Belum ada faktur untuk diekspor.'); break; }
      download(`tagihin-faktur-${today()}.csv`, '\ufeff' + L.invoicesToCsv(state.invoices, today()), 'text/csv;charset=utf-8');
      toast('CSV diunduh.');
      break;
    }
    case 'demo': loadDemo(); break;
    default:
  }
});

document.addEventListener('input', (e) => {
  if (e.target.id === 'q') { query = e.target.value; renderRows(today()); }
});

document.getElementById('skip').addEventListener('click', (e) => { e.preventDefault(); main.focus(); });
window.addEventListener('hashchange', route);
window.addEventListener('storage', (e) => {
  if (e.key === KEY && !$('#dlg').open && !$('#f')) { state = load(); route(); }
});

// ---------- mulai ----------

route();
try { navigator.storage?.persist?.(); } catch { /* abaikan */ }
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('/sw.js').catch(() => { /* offline-first itu bonus, bukan syarat */ });
}
