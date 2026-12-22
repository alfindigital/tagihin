// Isi halaman depan dan panduan. Contohnya dihitung js/lib.js saat build,
// jadi angka di panduan tidak bisa berbeda dari hasil di aplikasi.
import * as L from '../../js/lib.js';

export const NAMA = 'Tagihin';
export const IKON_TEKS = 'Tagihin';
export const SITUS = 'https://tagihin-e0d.pages.dev';
export const WARNA = '#1f5b46';
export const TEMA = 'light';
export const KATEGORI = 'BusinessApplication';

const rp = L.formatRupiah;
const usaha = { name: 'Studio Contoh', bank: 'Bank Contoh 000-000-0000 a.n. Studio Contoh' };
const faktur = {
  number: L.nextInvoiceNumber('INV-', ['INV-001']), date: '2027-01-04', dueDate: L.addDays('2027-01-04', 14),
  client: { name: 'CV Maju Contoh', phone: '0812-0000-0002' },
  items: [{ desc: 'Foto produk', qty: 12000, price: 45000 }, { desc: 'Editing', qty: 2500, price: 120000 }],
  discountType: 'pct', discountValue: 1000, taxBp: 0, notes: '', paidDate: '',
};
const total = L.computeTotals(faktur);
const pajak = L.computeTotals({ ...faktur, taxBp: 1100 });
const TELAT = L.addDays(faktur.dueDate, 3);
const DEKAT = L.addDays(faktur.dueDate, -5);

export const BERANDA = {
  judul: 'Tagihin: Buat Invoice dan Faktur Gratis, Simpan PDF',
  deskripsi: 'Buat invoice untuk freelancer dan usaha kecil, simpan PDF, kirim lewat WhatsApp, dan pantau yang belum bayar. Gratis, tanpa akun, bisa offline.',
  bagian: [
    {
      h2: 'Buat faktur, kirim, lalu pantau yang belum bayar',
      p: [
        'Tagihin dibuat untuk freelancer dan usaha jasa kecil di Indonesia. Faktur, atau invoice, adalah surat tagihan berisi rincian pekerjaan dan jumlah yang harus dibayar.',
        'Nomor faktur naik otomatis, totalnya dihitung sendiri, dan statusnya mengikuti tanggal jatuh tempo.',
      ],
    },
    {
      h2: 'Cara mulai',
      ol: [
        'Isi nama usaha, nomor telepon, dan rekening di menu Usaha & data. Logo boleh dikosongkan.',
        'Buat tagihan pertama, lalu isi klien, rincian pekerjaan, dan jatuh tempo.',
        'Simpan sebagai PDF, atau buka WhatsApp dengan pesan yang sudah terisi.',
        'Tandai lunas saat uangnya masuk.',
      ],
    },
    {
      h2: 'Batas yang perlu kamu tahu',
      ul: [
        'Data ada di satu browser di satu perangkat. Unduh cadangan secara berkala.',
        'Hanya Rupiah, dengan satu tarif pajak per faktur.',
        'Fakturnya bukan e-Faktur pajak, dan aplikasi tidak mengurus meterai atau pelaporan pajak.',
      ],
    },
  ],
  tanyaJawab: [
    ['Apakah Tagihin gratis?', 'Ya. Tidak ada akun, iklan, batas jumlah faktur dari kami, atau tanda air. Penyimpanan browser sendiri terbatas, sekitar 5 MB.'],
    ['Apakah data klienku dikirim ke server?', 'Tidak. Data usaha, klien, dan faktur tersimpan di browser perangkatmu. Isi pesan baru sampai ke WhatsApp kalau kamu menekan tombol WhatsApp.'],
    ['Bisa dipakai tanpa internet?', 'Bisa, sesudah halamannya pernah dibuka sekali dengan internet.'],
  ],
};

export const HALAMAN = [
  {
    jalur: '/contoh-invoice-jasa/',
    h1: 'Contoh invoice jasa dan cara menghitungnya',
    tanya: 'Apa saja yang harus ditulis di invoice jasa?',
    judul: 'Contoh Invoice Jasa Freelance dan Isinya | Tagihin',
    deskripsi: 'Contoh invoice jasa lengkap: nomor, jatuh tempo, rincian, diskon, pajak, dan rekening. Ada cara menghitung totalnya, dan bisa langsung dibuat gratis.',
    buka: ['Buat invoice sekarang', '#/baru'],
    bagian: [
      {
        h2: 'Isi yang perlu ada',
        ul: [
          'Nama usaha dan kontakmu, serta nama kliennya.',
          'Nomor faktur yang tidak kembar, tanggal, dan jatuh tempo.',
          'Rincian pekerjaan: jumlah, harga, dan totalnya.',
          'Rekening tujuan pembayaran.',
        ],
      },
      {
        h2: 'Contoh rinciannya',
        p: [`Faktur ${faktur.number} dari ${usaha.name} untuk ${faktur.client.name}, tanggal ${L.formatDateID(faktur.date)}, jatuh tempo ${L.formatDateID(faktur.dueDate)}. Datanya fiktif.`],
        tabel: {
          nama: 'Rincian invoice contoh', kepala: ['Rincian', 'Jumlah x harga', 'Total'],
          baris: [
            ...faktur.items.map((i) => [i.desc, `${L.formatQty(i.qty)} x ${rp(i.price)}`, rp(L.lineTotal(i.qty, i.price))]),
            ['Subtotal', '', rp(total.subtotal)],
            [`Diskon ${L.formatPct(faktur.discountValue)}%`, '', `-${rp(total.discount)}`],
            ['Yang harus dibayar', '', rp(total.total)],
          ],
        },
      },
      {
        h2: 'Urutan hitungnya',
        rumus: 'Total = subtotal - diskon + pajak dari nilai sesudah diskon',
        p: [
          'Jumlah boleh pecahan, misalnya 2,5 jam. Uangnya dihitung dalam rupiah penuh.',
          `Kalau faktur yang sama diberi pajak ${L.formatPct(1100)}%, pajaknya ${rp(pajak.tax)} dan totalnya jadi ${rp(pajak.total)}. Isi pajak hanya kalau usahamu memang memungutnya.`,
        ],
      },
    ],
    tanyaJawab: [
      ['Apa bedanya invoice dan kuitansi?', 'Invoice dikirim untuk menagih, sebelum dibayar. Kuitansi adalah bukti bahwa uangnya sudah diterima.'],
      ['Bagaimana format nomor invoice yang baik?', 'Pakai awalan yang tetap dan angka yang naik, misalnya INV-001 lalu INV-002. Tagihin menaikkannya otomatis, dan awalannya bisa kamu ganti.'],
      ['Bagaimana cara menyimpannya sebagai PDF?', 'Buka fakturnya, tekan "Cetak atau simpan PDF", lalu pilih "Simpan sebagai PDF". Matikan opsi header dan footer supaya bersih.'],
      ['Apakah invoice ini sama dengan e-Faktur?', 'Tidak. Ini tagihan biasa, bukan dokumen pajak dari sistem Direktorat Jenderal Pajak.'],
    ],
  },
  {
    jalur: '/pesan-tagihan-whatsapp/',
    h1: 'Contoh pesan menagih pembayaran lewat WhatsApp',
    tanya: 'Bagaimana menagih klien dengan jelas dan tetap sopan?',
    judul: 'Contoh Pesan Tagihan WhatsApp yang Sopan | Tagihin',
    deskripsi: 'Contoh pesan WhatsApp untuk mengirim invoice dan mengingatkan yang terlambat bayar. Nomor, total, dan jatuh temponya bisa terisi otomatis.',
    buka: ['Lihat yang belum bayar', '#/tempo'],
    bagian: [
      {
        h2: 'Pesan saat mengirim tagihan',
        p: ['Tulis nomor, jatuh tempo, total, dan rekening. Klien jadi tidak perlu bertanya lagi.'],
        pre: L.waMessage(faktur, usaha, faktur.date),
      },
      {
        h2: 'Pesan pengingat',
        p: [`Contoh ini untuk tagihan yang ${L.dueText(faktur, TELAT)}. Kalau belum lewat, tulisannya berubah jadi "${L.dueText(faktur, DEKAT)}".`],
        pre: L.waMessage(faktur, usaha, TELAT, 'pengingat'),
      },
      {
        h2: 'Cara mengirimnya dari Tagihin',
        ol: [
          'Buka menu Jatuh tempo. Tagihan diurutkan dari jatuh tempo yang paling awal.',
          'Tekan "Ingatkan lewat WhatsApp". Chat klien terbuka dengan pesan yang sudah terisi. Kalau nomornya kosong, kamu pilih penerimanya di WhatsApp.',
          'Baca lagi, ubah kalau perlu, lalu kirim.',
          'Kalau sudah dibayar, tekan "Tandai lunas" dan isi tanggalnya.',
        ],
      },
    ],
    tanyaJawab: [
      ['Apakah Tagihin mengirim pengingat otomatis?', 'Tidak. Tagihin hanya menyiapkan pesannya. Kamu yang menekan kirim.'],
      ['Bisakah PDF-nya langsung terlampir di WhatsApp?', 'Tidak bisa lewat tautan. Simpan PDF dulu, lalu lampirkan sendiri di chat.'],
      ['Kapan tagihan dianggap terlambat?', 'Sehari sesudah tanggal jatuh tempo. Di hari jatuh temponya sendiri belum dihitung terlambat.'],
      ['Nomor kliennya harus ditulis bagaimana?', 'Boleh 0812, 62812, atau +62812. Semuanya dikenali.'],
    ],
  },
];
