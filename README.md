# BKP e-Request

Sistem Pengajuan Barang internal **PT. Bagaskara Konstruksi Putra**.

- **Frontend**: HTML + Bootstrap + JS murni (SPA sederhana)
- **Backend**: Node.js + Express
- **Database**: Google Sheets
- **Deploy**: GitHub + Railway (backend) + Netlify (frontend)

---

## 📁 Struktur

```
.
├── Index.html              # entry page (frontend)
├── pages/                  # partial HTML (dashboard, barang, dll)
├── js/                     # frontend scripts
├── css/style.css           # styling
├── assets/img/             # logo
├── server.js               # Express backend
├── package.json
├── netlify.toml            # konfigurasi Netlify (frontend)
├── _redirects              # SPA fallback Netlify
├── Procfile                # konfigurasi Railway (backend)
├── railway.json            # alt konfigurasi Railway (Nixpacks)
└── .env.example            # template env vars
```

---

## 🚀 Cara jalanin lokal

```bash
# 1) install
npm install

# 2) siapkan env
cp .env.example .env
# edit GOOGLE_CREDENTIALS (paste JSON service account) &
#       SPREADSHEET_ID (id Google Sheets Anda)

# 3) jalanin
npm start
# → server di http://localhost:3000
```

Buka `Index.html` di browser (atau pakai Live Server / `python -m http.server`).

---

## 🌐 Deploy GitHub → Railway (backend)

1. Push repo ke GitHub.
2. Di Railway: **New Project → Deploy from GitHub Repo** → pilih repo ini.
3. Set **Variables**:
   - `GOOGLE_CREDENTIALS` = (paste isi file JSON service account, satu baris)
   - `SPREADSHEET_ID` = (id Google Sheets)
4. Railway otomatis memberi `PORT` — server sudah pakai `process.env.PORT`.
5. URL backend Railway akan jadi: `https://<nama>.up.railway.app`

---

## 🎨 Deploy frontend ke Netlify

Opsi A — **drag-and-drop**:
- Drag folder ini (yang berisi `Index.html` + `pages/` + `js/` + `css/`) ke Netlify Drop.

Opsi B — **dari GitHub**:
1. Di Netlify: **Add new site → Import from Git** → pilih repo yang sama.
2. Set publish directory = `.` (root).
3. Deploy.

Setelah deploy, ganti `API_URL` di `js/api.js` ke URL Railway Anda dan re-deploy.

---

## 🧾 Header spreadsheet yang dibutuhkan

Buat spreadsheet baru di Google Sheets lalu share ke **client_email** yang ada di
`GOOGLE_CREDENTIALS` (akses **Editor**). Lalu buat sheet-sheet berikut persis
dengan header di baris pertama:

### Users — `A:G`
| A | B | C | D | E | F | G |
|---|---|---|---|---|---|---|
| ID | NAMA | USERNAME | PASSWORD | ROLE | STATUS | CREATED_AT |

- `PASSWORD` = hash SHA-256 plain text (server otomatis hash saat create/update).
- `ROLE` salah satu: `Admin`, `Manager`, `Owner`, `Pengaju`
- `STATUS` = `ACTIVE` / `INACTIVE`

### Barang — `A:H`
| A | B | C | D | E | F | G | H |
|---|---|---|---|---|---|---|---|
| ID | KODE | NAMA | KATEGORI | SATUAN | STOK | STATUS | CREATED_AT |

### Pengajuan — `A:L`
| A |B |C |D |E |F |G |H |I |J |K |L |
|---|---|---|---|---|---|---|---|---|---|---|---|
| ID | NO_REQUEST | TANGGAL | USER | TOTAL_ITEM | KETERANGAN | STATUS | APPROVAL1 | APPROVAL2 | APPROVED_AT | CREATED_AT | (cadangan) |

`STATUS`: `MENUNGGU_MANAGER` → `MENUNGGU_OWNER` → `DISETUJUI` / `DITOLAK`

### DetailPengajuan — `A:F`
| A | B | C | D | E | F |
|---|---|---|---|---|---|
| ID | ID_PENGAJUAN | NAMA_BARANG | QTY | SATUAN | CREATED_AT |

### ActivityLog — `A:E`
| A | B | C | D | E |
|---|---|---|---|---|
| ID | USER | AKTIVITAS | KETERANGAN | WAKTU |

### ApprovalLog — `A:G`
| A | B | C | D | E | F | G |
|---|---|---|---|---|---|---|
| ID | ID_PENGAJUAN | NO_REQUEST | APPROVER | ROLE | AKSI | WAKTU |

---

## 🔐 Service account Google Sheets

1. Google Cloud Console → pilih/buat project.
2. **APIs & Services → Library** → enable **Google Sheets API**.
3. **IAM & Admin → Service Accounts** → Create service account.
4. Setelah dibuat, klik **Keys → Add Key → Create new → JSON**.
5. Copy seluruh isi JSON ke env var `GOOGLE_CREDENTIALS` (paste sebagai 1 baris).
6. Buka Spreadsheet → **Share** → paste `client_email` dari JSON → role **Editor**.

---

## 🧪 Test cepat (curl)

```bash
# login
curl -X POST https://bkp-erequest-production.up.railway.app/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}'

# list barang
curl https://bkp-erequest-production.up.railway.app/barang

# health
curl https://bkp-erequest-production.up.railway.app/
```

---

## 🐞 Bug yang diperbaiki di versi ini

- `POST /barang` syntax error (koma hilang di destructuring) → server crash.
- `PUT /barang/:id` dideklarasikan 2x → handler dobel.
- `saveActivity` overwrite seluruh sheet → race condition pada concurrent access.
- Validasi username kosong/duplikat ditambahkan.
- Hardcoded port `3000` diganti `process.env.PORT` (untuk Railway).
- Search barang frontend: uppercase keys sesuai response API.
- `approval.js` handler `.btn-detail-approval` dobel → sudah digabung.
- Dashboard "Recent Activity" tidak pernah terisi → ditambah endpoint `/activity`.
- Tombol Approve/Reject disembunyikan kalau bukan role/status yang sesuai.
- HTML escape (`escapeHtml`) diterapkan → mencegah XSS dari data Sheets.

---

## 📜 Lisensi

Internal — PT. Bagaskara Konstruksi Putra.

