/* ==========================================
   BKP e-Request - Backend Server
   Express + Google Sheets API
   ========================================== */

console.log("SERVER START");

const express = require("express");
const cors = require("cors");
const { google } = require("googleapis");
const crypto = require("crypto");

const app = express();

app.use(cors());
app.use(express.json({ limit: "10mb" }));

/* ==========================================
   GOOGLE AUTH
   ========================================== */

const auth = new google.auth.GoogleAuth({
    credentials: JSON.parse(process.env.GOOGLE_CREDENTIALS),
    scopes: ["https://www.googleapis.com/auth/spreadsheets"]
});

const sheets = google.sheets({
    version: "v4",
    auth
});

const SPREADSHEET_ID = process.env.SPREADSHEET_ID
    || "1DlBjhF4cMIhyoZIVNxVqlf9i2090HhJ8BnDPmNggH88";

/* ==========================================
   UTILITIES
   ========================================== */

const JAKARTA_TZ = "Asia/Jakarta";

function nowJakarta() {
    return new Date().toLocaleString("id-ID", { timeZone: JAKARTA_TZ });
}

const sha256 = (text) =>
    crypto.createHash("sha256").update(String(text)).digest("hex");

/* ==========================================
   ACTIVITY LOG (append, no overwrite)
   ========================================== */

async function saveActivity(user, aktivitas, keterangan) {

    if (!user) user = "SYSTEM";
    if (!aktivitas) aktivitas = "UNKNOWN";
    if (!keterangan) keterangan = "-";

    try {
        await sheets.spreadsheets.values.append({
            spreadsheetId: SPREADSHEET_ID,
            range: "ActivityLog!A:E",
            valueInputOption: "USER_ENTERED",
            requestBody: {
                values: [[
                    crypto.randomUUID(),
                    user,
                    aktivitas,
                    keterangan,
                    nowJakarta()
                ]]
            }
        });
    } catch (err) {
        console.log("saveActivity error:", err.message);
    }
}

/* ==========================================
   GENERIC HELPERS
   ========================================== */

async function getSheet(range) {
    const result = await sheets.spreadsheets.values.get({
        spreadsheetId: SPREADSHEET_ID,
        range
    });
    return result.data.values || [];
}

async function overwriteSheet(range, rows) {
    // clear + re-write (untuk full-row updates seperti delete/edit)
    await sheets.spreadsheets.values.clear({
        spreadsheetId: SPREADSHEET_ID,
        range
    });
    if (!rows || rows.length === 0) return;

    await sheets.spreadsheets.values.update({
        spreadsheetId: SPREADSHEET_ID,
        range: range.split(":")[0], // "Sheet!A1"
        valueInputOption: "USER_ENTERED",
        requestBody: { values: rows }
    });
}

/* ==========================================
   USERS
   ========================================== */

app.get("/users", async (req, res) => {
    try {
        const rows = await getSheet("Users!A:G");
        rows.shift();

        const data = rows.map(r => ({
            ID: r[0] || "",
            NAMA: r[1] || "",
            USERNAME: r[2] || "",
            ROLE: r[4] || "",
            STATUS: r[5] || "",
            CREATED_AT: r[6] || ""
        }));

        res.json({ success: true, data });
    } catch (err) {
        console.log(err);
        res.json({ success: false, message: err.message });
    }
});

app.post("/users", async (req, res) => {
    try {
        const { nama, username, password, role, status } = req.body || {};

        if (!nama || !username || !password || !role) {
            return res.json({
                success: false,
                message: "Nama, username, password, dan role wajib diisi."
            });
        }

        // Cek duplikat username
        const rows = await getSheet("Users!A:G");
        rows.shift();
        const exists = rows.find(r =>
            (r[2] || "").toLowerCase() === String(username).toLowerCase()
        );
        if (exists) {
            return res.json({
                success: false,
                message: "Username sudah dipakai."
            });
        }

        const id = crypto.randomUUID();

        await sheets.spreadsheets.values.append({
            spreadsheetId: SPREADSHEET_ID,
            range: "Users!A:G",
            valueInputOption: "USER_ENTERED",
            requestBody: {
                values: [[
                    id,
                    nama,
                    username,
                    sha256(password),
                    role,
                    status || "ACTIVE",
                    nowJakarta()
                ]]
            }
        });

        await saveActivity(nama, "TAMBAH USER", username);

        res.json({ success: true, message: "User berhasil ditambahkan" });
    } catch (err) {
        console.log(err);
        res.json({ success: false, message: err.message });
    }
});

app.put("/users/:id", async (req, res) => {
    try {
        const id = req.params.id;
        const { nama, username, password, role, status } = req.body || {};

        const rows = await getSheet("Users!A:G");
        const header = rows.shift();
        const index = rows.findIndex(r => r[0] === id);

        if (index === -1) {
            return res.json({ success: false, message: "User tidak ditemukan" });
        }

        const current = rows[index];
        const finalNama   = (nama     ?? current[1]) || "";
        const finalUname  = (username ?? current[2]) || "";
        const finalRole   = (role     ?? current[4]) || "";
        const finalStatus = (status   ?? current[5]) || "ACTIVE";

        if (!finalNama || !finalUname || !finalRole) {
            return res.json({
                success: false,
                message: "Nama, username, dan role wajib diisi."
            });
        }

        let hash = current[3] || "";
        if (password && String(password).trim() !== "") {
            hash = sha256(password);
        }

        rows[index] = [
            id,
            finalNama,
            finalUname,
            hash,
            finalRole,
            finalStatus,
            current[6] || nowJakarta()
        ];

        await overwriteSheet("Users!A:G", [header, ...rows]);

        await saveActivity(finalNama, "UPDATE USER", finalUname);

        res.json({ success: true, message: "User berhasil diupdate" });
    } catch (err) {
        console.log(err);
        res.json({ success: false, message: err.message });
    }
});

app.delete("/users/:id", async (req, res) => {
    try {
        const id = req.params.id;

        const rows = await getSheet("Users!A:G");
        const header = rows.shift();
        const index = rows.findIndex(r => r[0] === id);

        if (index === -1) {
            return res.json({ success: false, message: "User tidak ditemukan" });
        }

        const deletedNama = rows[index][1] || "";
        rows.splice(index, 1);

        await overwriteSheet("Users!A:G", [header, ...rows]);

        await saveActivity(deletedNama, "HAPUS USER", id);

        res.json({ success: true, message: "User berhasil dihapus" });
    } catch (err) {
        console.log(err);
        res.json({ success: false, message: err.message });
    }
});

/* ==========================================
   LOGIN
   ========================================== */

app.post("/login", async (req, res) => {
    const { username, password } = req.body || {};

    if (!username || !password) {
        return res.json({
            success: false,
            message: "Username dan password wajib diisi."
        });
    }

    try {
        const rows = await getSheet("Users!A:G");
        rows.shift();

        const hash = sha256(password);

        const user = rows.find(r =>
            (r[2] || "") === username &&
            (r[3] || "") === hash &&
            (r[5] || "") === "ACTIVE"
        );

        if (!user) {
            return res.json({
                success: false,
                message: "Username atau Password salah"
            });
        }

        await saveActivity(user[1], "LOGIN", "Login ke sistem");

        res.json({
            success: true,
            user: {
                id: user[0],
                nama: user[1],
                role: user[4]
            }
        });
    } catch (err) {
        console.log(err);
        res.status(500).json({ success: false, message: err.message });
    }
});

/* ==========================================
   BARANG
   ========================================== */

app.get("/barang", async (req, res) => {
    try {
        const rows = await getSheet("Barang!A:H");
        rows.shift();

        const data = rows.map(r => ({
            ID: r[0] || "",
            KODE: r[1] || "",
            NAMA: r[2] || "",
            KATEGORI: r[3] || "",
            SATUAN: r[4] || "",
            STOK: r[5] || "0",
            STATUS: r[6] || "ACTIVE",
            CREATED_AT: r[7] || ""
        }));

        res.json({ success: true, data });
    } catch (err) {
        console.log(err);
        res.json({ success: false, message: err.message });
    }
});

app.post("/barang", async (req, res) => {
    try {
        const { kode, nama, kategori, satuan, stok, namaUser } = req.body || {};

        if (!nama) {
            return res.json({
                success: false,
                message: "Nama barang wajib diisi."
            });
        }

        const id = crypto.randomUUID();

        await sheets.spreadsheets.values.append({
            spreadsheetId: SPREADSHEET_ID,
            range: "Barang!A:H",
            valueInputOption: "USER_ENTERED",
            requestBody: {
                values: [[
                    id,
                    kode || "",
                    nama,
                    kategori || "",
                    satuan || "",
                    String(stok ?? "0"),
                    "ACTIVE",
                    nowJakarta()
                ]]
            }
        });

        await saveActivity(namaUser, "TAMBAH BARANG", nama);

        res.json({ success: true, message: "Barang berhasil ditambahkan" });
    } catch (err) {
        console.log(err);
        res.json({ success: false, message: err.message });
    }
});

app.put("/barang/:id", async (req, res) => {
    try {
        const id = req.params.id;
        const { kode, nama, kategori, satuan, stok, status, namaUser } = req.body || {};

        const rows = await getSheet("Barang!A:H");
        const header = rows.shift();
        const index = rows.findIndex(r => r[0] === id);

        if (index === -1) {
            return res.json({
                success: false,
                message: "Barang tidak ditemukan"
            });
        }

        const current = rows[index];
        const rowNum = index + 2; // +1 for header, +1 for 1-based

        const finalKode     = (kode      ?? current[1]) || "";
        const finalNama     = (nama      ?? current[2]) || "";
        const finalKategori = (kategori  ?? current[3]) || "";
        const finalSatuan   = (satuan    ?? current[4]) || "";
        const finalStok     = (stok      ?? current[5]) || "0";
        const finalStatus   = (status    ?? current[6]) || "ACTIVE";

        if (!finalNama) {
            return res.json({
                success: false,
                message: "Nama barang wajib diisi."
            });
        }

        await sheets.spreadsheets.values.update({
            spreadsheetId: SPREADSHEET_ID,
            range: `Barang!A${rowNum}:H${rowNum}`,
            valueInputOption: "USER_ENTERED",
            requestBody: {
                values: [[
                    id,
                    finalKode,
                    finalNama,
                    finalKategori,
                    finalSatuan,
                    String(finalStok),
                    finalStatus,
                    current[7] || nowJakarta()
                ]]
            }
        });

        await saveActivity(namaUser, "UPDATE BARANG", finalNama);

        res.json({ success: true, message: "Barang berhasil diupdate" });
    } catch (err) {
        console.log(err);
        res.json({ success: false, message: err.message });
    }
});

app.delete("/barang/:id", async (req, res) => {
    try {
        const id = req.params.id;
        const { namaUser } = req.body || {};

        const rows = await getSheet("Barang!A:H");
        const header = rows.shift();
        const index = rows.findIndex(r => r[0] === id);

        if (index === -1) {
            return res.json({
                success: false,
                message: "Barang tidak ditemukan"
            });
        }

        const deletedNama = rows[index][2] || id;
        rows.splice(index, 1);

        await overwriteSheet("Barang!A:H", [header, ...rows]);

        await saveActivity(namaUser, "HAPUS BARANG", deletedNama);

        res.json({ success: true, message: "Barang berhasil dihapus" });
    } catch (err) {
        console.log(err);
        res.json({ success: false, message: err.message });
    }
});

/* ==========================================
   PENGAJUAN
   ========================================== */

function mapPengajuanRow(r) {
    return {
        ID: r[0] || "",
        NO_REQUEST: r[1] || "",
        TANGGAL: r[2] || "",
        USER: r[3] || "",
        TOTAL_ITEM: r[4] || "0",
        KETERANGAN: r[5] || "",
        STATUS: r[6] || "",
        APPROVAL1: r[7] || "",
        APPROVAL2: r[8] || "",
        APPROVED_AT: r[9] || "",
        CREATED_AT: r[10] || ""
    };
}

app.get("/pengajuan", async (req, res) => {
    try {
        const rows = await getSheet("Pengajuan!A:L");
        rows.shift();
        const data = rows.map(mapPengajuanRow);
        res.json({ success: true, data });
    } catch (err) {
        console.log(err);
        res.json({ success: false, message: err.message });
    }
});

app.post("/pengajuan", async (req, res) => {
    try {
        const { tanggal, user, keterangan, detail } = req.body || {};

        if (!user) {
            return res.json({
                success: false,
                message: "Nama pengaju wajib diisi."
            });
        }
        if (!Array.isArray(detail) || detail.length === 0) {
            return res.json({
                success: false,
                message: "Detail barang wajib diisi."
            });
        }

        const id = crypto.randomUUID();
        const noRequest = "REQ-" + Date.now();
        const created = nowJakarta();

        await sheets.spreadsheets.values.append({
            spreadsheetId: SPREADSHEET_ID,
            range: "Pengajuan!A:L",
            valueInputOption: "USER_ENTERED",
            requestBody: {
                values: [[
                    id,
                    noRequest,
                    tanggal || "",
                    user,
                    String(detail.length),
                    keterangan || "",
                    "MENUNGGU_MANAGER",
                    "",
                    "",
                    "",
                    created,
                    ""
                ]]
            }
        });

        const detailRows = detail.map(item => [
            crypto.randomUUID(),
            id,
            item.nama || "",
            String(item.qty ?? 0),
            item.satuan || "",
            created
        ]);

        await sheets.spreadsheets.values.append({
            spreadsheetId: SPREADSHEET_ID,
            range: "DetailPengajuan!A:F",
            valueInputOption: "USER_ENTERED",
            requestBody: { values: detailRows }
        });

        await saveActivity(user, "PENGAJUAN", noRequest);

        res.json({
            success: true,
            message: "Pengajuan berhasil dibuat",
            noRequest
        });
    } catch (err) {
        console.log(err);
        res.json({ success: false, message: err.message });
    }
});

app.delete("/pengajuan/:id", async (req, res) => {
    try {
        const id = req.params.id;

        const rows = await getSheet("Pengajuan!A:L");
        const header = rows.shift();
        const data = rows.filter(r => r[0] !== id);

        await overwriteSheet("Pengajuan!A:L", [header, ...data]);

        const detailRows = await getSheet("DetailPengajuan!A:F");
        const detailHeader = detailRows.shift();
        const detailData = detailRows.filter(r => (r[1] || "") !== id);

        await overwriteSheet(
            "DetailPengajuan!A:F",
            [detailHeader, ...detailData]
        );

        await saveActivity("SYSTEM", "HAPUS PENGAJUAN", id);

        res.json({ success: true, message: "Pengajuan berhasil dihapus." });
    } catch (err) {
        console.log(err);
        res.json({ success: false, message: err.message });
    }
});

/* ==========================================
   APPROVAL
   ========================================== */

app.get("/approval/manager", async (req, res) => {
    try {
        const rows = await getSheet("Pengajuan!A:L");
        rows.shift();
        const data = rows
            .map(mapPengajuanRow)
            .filter(x => x.STATUS === "MENUNGGU_MANAGER");
        res.json({ success: true, data });
    } catch (err) {
        console.log(err);
        res.json({ success: false, message: err.message });
    }
});

app.get("/approval/owner", async (req, res) => {
    try {
        const rows = await getSheet("Pengajuan!A:L");
        rows.shift();
        const data = rows
            .map(mapPengajuanRow)
            .filter(x => x.STATUS === "MENUNGGU_OWNER");
        res.json({ success: true, data });
    } catch (err) {
        console.log(err);
        res.json({ success: false, message: err.message });
    }
});

app.get("/approval/all", async (req, res) => {
    try {
        const rows = await getSheet("Pengajuan!A:L");
        rows.shift();
        const data = rows.map(mapPengajuanRow);
        res.json({ success: true, data });
    } catch (err) {
        console.log(err);
        res.json({ success: false, message: err.message });
    }
});

app.get("/approval/detail/:id", async (req, res) => {
    try {
        const id = req.params.id;

        const rows = await getSheet("Pengajuan!A:L");
        rows.shift();
        const row = rows.find(r => r[0] === id);

        if (!row) {
            return res.json({
                success: false,
                message: "Data tidak ditemukan"
            });
        }

        const header = mapPengajuanRow(row);

        const detailRows = await getSheet("DetailPengajuan!A:F");
        detailRows.shift();

        const detail = detailRows
            .filter(r => r[1] === id)
            .map(r => ({
                ID: r[0],
                BARANG: r[2] || "",
                QTY: r[3] || "0",
                SATUAN: r[4] || ""
            }));

        res.json({ success: true, header, detail });
    } catch (err) {
        console.log(err);
        res.json({ success: false, message: err.message });
    }
});

app.put("/approval/:id", async (req, res) => {
    try {
        const { aksi, user } = req.body || {};
        const id = req.params.id;

        if (!aksi || !user) {
            return res.json({
                success: false,
                message: "Aksi dan user wajib diisi."
            });
        }

        const rows = await getSheet("Pengajuan!A:L");
        const header = rows.shift();
        const index = rows.findIndex(r => r[0] === id);

        if (index === -1) {
            return res.json({
                success: false,
                message: "Data tidak ditemukan"
            });
        }

        const row = rows[index];
        const rowNum = index + 2;
        const now = nowJakarta();

        while (row.length < 11) row.push("");

        if (aksi === "approve" || aksi === "APPROVE") {
            if (row[6] === "MENUNGGU_MANAGER") {
                row[6] = "MENUNGGU_OWNER";
                row[7] = user;
            } else if (row[6] === "MENUNGGU_OWNER") {
                row[6] = "DISETUJUI";
                row[8] = user;
                row[9] = now;
            } else {
                return res.json({
                    success: false,
                    message: "Status pengajuan tidak bisa di-approve."
                });
            }
        } else if (aksi === "reject" || aksi === "REJECT") {
            row[6] = "DITOLAK";
            if (!row[7]) {
                row[7] = user;
            } else if (!row[8]) {
                row[8] = user;
            }
            row[9] = now;
        } else {
            return res.json({
                success: false,
                message: "Aksi tidak dikenal. Gunakan approve / reject."
            });
        }

        rows[index] = row;

        await sheets.spreadsheets.values.update({
            spreadsheetId: SPREADSHEET_ID,
            range: `Pengajuan!A${rowNum}:L${rowNum}`,
            valueInputOption: "USER_ENTERED",
            requestBody: { values: [row] }
        });

        await sheets.spreadsheets.values.append({
            spreadsheetId: SPREADSHEET_ID,
            range: "ApprovalLog!A:G",
            valueInputOption: "USER_ENTERED",
            requestBody: {
                values: [[
                    crypto.randomUUID(),
                    row[0],
                    row[1],
                    user,
                    "",
                    aksi.toUpperCase(),
                    now
                ]]
            }
        });

        const pesan = (aksi.toLowerCase() === "approve")
            ? "Pengajuan berhasil disetujui"
            : "Pengajuan berhasil ditolak";

        res.json({ success: true, message: pesan });
    } catch (err) {
        console.log(err);
        res.json({ success: false, message: err.message });
    }
});

/* ==========================================
   ACTIVITY FEED
   ========================================== */

app.get("/activity", async (req, res) => {
    try {
        const rows = await getSheet("ActivityLog!A:E");
        rows.shift();

        const data = rows
            .map(r => ({
                ID: r[0] || "",
                USER: r[1] || "",
                AKTIVITAS: r[2] || "",
                KETERANGAN: r[3] || "",
                WAKTU: r[4] || ""
            }))
            .reverse()
            .slice(0, 10);

        res.json({ success: true, data });
    } catch (err) {
        console.log(err);
        res.json({ success: false, message: err.message });
    }
});

/* ==========================================
   DASHBOARD
   ========================================== */

app.get("/dashboard", async (req, res) => {
    try {
        const rows = await getSheet("Pengajuan!A:L");
        rows.shift();
        const data = rows.map(r => ({
            ID: r[0] || "",
            NO_REQUEST: r[1] || "",
            TANGGAL: r[2] || "",
            USER: r[3] || "",
            TOTAL_ITEM: r[4] || "0",
            KETERANGAN: r[5] || "",
            STATUS: r[6] || ""
        }));
        res.json({ success: true, data });
    } catch (err) {
        console.log(err);
        res.json({ success: false, message: err.message });
    }
});

/* ==========================================
   HEALTH CHECK
   ========================================== */

app.get("/", (req, res) => {
    res.json({
        success: true,
        message: "BKP e-Request API is running",
        time: nowJakarta()
    });
});

/* ==========================================
   404 FALLBACK
   ========================================== */

app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "Endpoint tidak ditemukan: " + req.originalUrl
    });
});

/* ==========================================
   START SERVER
   ========================================== */

const PORT = process.env.PORT || 3000;

app.listen(PORT, "0.0.0.0", () => {
    console.log("Server running : http://localhost:" + PORT);
});

