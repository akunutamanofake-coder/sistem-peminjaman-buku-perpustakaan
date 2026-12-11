# Sistem Peminjaman Buku Perpustakaan — Fullstack

Aplikasi fullstack menggunakan **HTML/CSS/JavaScript**, **Node.js + Express**, dan **SQLite**.

## Persyaratan
- Node.js versi 18 atau lebih baru
- Koneksi internet saat pertama kali mengunduh dependency dan untuk memuat Google Fonts/foto sampul

## Cara menjalankan
1. Ekstrak ZIP.
2. Buka folder proyek melalui VS Code.
3. Buka terminal di folder proyek.
4. Jalankan `npm install`.
5. Jalankan `npm start`.
6. Buka `http://localhost:3000` di browser.

Database `perpustakaan.db` dibuat otomatis saat server pertama kali dijalankan. Data transaksi tersimpan di SQLite, bukan LocalStorage.

## Fitur dan implementasi
- **Searching**: pencarian judul, penulis, dan kategori di endpoint `GET /api/books`.
- **Sorting**: judul A–Z/Z–A, tahun terbaru, dan stok terbanyak melalui parameter `sort`.
- **Queue (FIFO)**: permintaan peminjaman disimpan pada tabel `borrow_queue`; proses mengambil antrean waiting dengan ID paling kecil.
- **Stack (LIFO)**: riwayat aktivitas disimpan pada tabel `activities`; operasi POP menghapus aktivitas dengan ID paling besar.
- **Peminjaman**: setelah antrean diproses, stok berkurang dan transaksi tercatat di tabel `loans`.
- **Pengembalian**: transaksi aktif ditutup dan stok buku bertambah.
- **CRUD buku**: API untuk tambah, ubah, hapus, dan daftar buku.
- **Dashboard**: statistik total buku, stok, peminjaman aktif, dan antrean.

## Endpoint API
| Method | Endpoint | Fungsi |
|---|---|---|
| GET | `/api/books` | Daftar + pencarian + sorting + filter |
| POST | `/api/books` | Tambah buku |
| PUT | `/api/books/:id` | Ubah buku |
| DELETE | `/api/books/:id` | Hapus buku |
| GET | `/api/queue` | Lihat antrean |
| POST | `/api/borrow` | Ajukan peminjaman |
| POST | `/api/queue/process` | Proses antrean FIFO |
| GET | `/api/loans` | Daftar pinjaman aktif |
| POST | `/api/loans/:id/return` | Pengembalian |
| GET | `/api/activities` | Riwayat / isi Stack |
| DELETE | `/api/activities/top` | POP Stack |
| DELETE | `/api/activities` | Kosongkan Stack |
| GET | `/api/stats` | Statistik dashboard |

## Catatan pengembangan
Ini fondasi fullstack untuk proyek pembelajaran. Belum ada autentikasi/otorisasi admin, manajemen anggota terpisah, validasi keamanan produksi, atau deployment. API CRUD buku tersedia; antarmuka admin untuk CRUD dapat ditambahkan sebagai tahap berikutnya.
