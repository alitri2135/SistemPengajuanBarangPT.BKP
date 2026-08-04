// =====================================
// PENGAJUAN
// =====================================

let pengajuan = [];
let detailPengajuan = [];
let daftarBarang = [];
let modalPengajuan = null;

function initPengajuan() {

    const modal = document.getElementById("pengajuanModal");
    if (!modal) return;

    modalPengajuan = new bootstrap.Modal(modal);

    loadBarangPengajuan();
    loadPengajuan();
}

async function loadPengajuan() {

    try {
        const json = await apiRequest("/pengajuan", "GET");

        if (!json.success) {
            Swal.fire("Error", json.message || "Gagal memuat pengajuan.", "error");
            return;
        }

        pengajuan = Array.isArray(json.data) ? json.data : [];
        renderPengajuan(pengajuan);

    } catch (err) {
        console.error(err);
        Swal.fire("Error", "Gagal mengambil data pengajuan.", "error");
    }
}

async function loadBarangPengajuan() {

    try {
        const json = await apiRequest("/barang", "GET");

        daftarBarang = (json.success && Array.isArray(json.data)) ? json.data : [];

        const select = document.getElementById("barangPengajuan");
        if (!select) return;

        select.innerHTML = "";

        if (daftarBarang.length === 0) {
            select.innerHTML = `<option value="">-- belum ada barang --</option>`;
            return;
        }

        daftarBarang.forEach(item => {
            select.innerHTML += `
                <option value="${escapeHtml(item.ID)}">
                    ${escapeHtml(item.KODE)} - ${escapeHtml(item.NAMA)}
                </option>`;
        });

        updateSatuan();

    } catch (err) {
        console.log(err);
    }
}

function updateSatuan() {

    const id = document.getElementById("barangPengajuan").value;
    const barang = daftarBarang.find(x => x.ID === id);

    const satuanInput = document.getElementById("satuanPengajuan");
    if (!satuanInput) return;

    satuanInput.value = barang ? (barang.SATUAN || "") : "";
}

document.addEventListener("change", function (e) {
    if (e.target.id === "barangPengajuan") updateSatuan();
});

function renderPengajuan(list) {

    const tbody = document.getElementById("pengajuanBody");
    if (!tbody) return;

    tbody.innerHTML = "";

    if (!list || list.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="text-center py-4 text-secondary">
                    Belum ada pengajuan.
                </td>
            </tr>`;
        const info = document.getElementById("infoPengajuan");
        if (info) info.innerHTML = "0 Data";
        return;
    }

    list.forEach((item, index) => {

        let badge = "bg-warning";
        if (item.STATUS === "MENUNGGU_OWNER") badge = "bg-info";
        if (item.STATUS === "DISETUJUI")      badge = "bg-success";
        if (item.STATUS === "DITOLAK")        badge = "bg-danger";

        tbody.innerHTML += `
            <tr>
                <td>${index + 1}</td>
                <td>${escapeHtml(item.NO_REQUEST)}</td>
                <td>${escapeHtml(item.TANGGAL)}</td>
                <td>${escapeHtml(item.USER)}</td>
                <td>${escapeHtml(item.TOTAL_ITEM)}</td>
                <td><span class="badge ${badge}">${escapeHtml(item.STATUS)}</span></td>
                <td>
                    <button class="btn btn-danger btn-sm btn-delete-pengajuan" data-id="${escapeHtml(item.ID)}">
                        <i class="bi bi-trash"></i>
                    </button>
                </td>
            </tr>`;
    });

    const info = document.getElementById("infoPengajuan");
    if (info) info.innerHTML = list.length + " Data";
}

function renderDetailPengajuan() {

    const tbody = document.getElementById("detailPengajuanBody");
    if (!tbody) return;

    tbody.innerHTML = "";

    if (detailPengajuan.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="6" class="text-center text-secondary">
                    Belum ada barang.
                </td>
            </tr>`;
        return;
    }

    detailPengajuan.forEach((item, index) => {
        tbody.innerHTML += `
            <tr>
                <td>${index + 1}</td>
                <td>${escapeHtml(item.kode)}</td>
                <td>${escapeHtml(item.nama)}</td>
                <td>${escapeHtml(item.qty)}</td>
                <td>${escapeHtml(item.satuan)}</td>
                <td>
                    <button class="btn btn-danger btn-sm btn-hapus-item" data-index="${index}">
                        <i class="bi bi-trash"></i>
                    </button>
                </td>
            </tr>`;
    });
}

document.addEventListener("click", function (e) {

    if (!e.target.closest("#btnTambahItem")) return;

    const id = document.getElementById("barangPengajuan").value;
    const qty = document.getElementById("qtyPengajuan").value;

    if (!id || !qty) {
        Swal.fire("Peringatan", "Barang dan Qty wajib diisi.", "warning");
        return;
    }

    const barang = daftarBarang.find(x => x.ID === id);
    if (!barang) {
        Swal.fire("Error", "Barang tidak ditemukan.", "error");
        return;
    }

    detailPengajuan.push({
        id: barang.ID,
        kode: barang.KODE,
        nama: barang.NAMA,
        satuan: barang.SATUAN,
        qty: qty
    });

    renderDetailPengajuan();
    document.getElementById("qtyPengajuan").value = "";
});

document.addEventListener("click", function (e) {

    const btn = e.target.closest(".btn-hapus-item");
    if (!btn) return;

    const idx = parseInt(btn.dataset.index, 10);
    if (isNaN(idx)) return;

    detailPengajuan.splice(idx, 1);
    renderDetailPengajuan();
});

document.addEventListener("click", function (e) {

    if (!e.target.closest("#btnTambahPengajuan")) return;

    detailPengajuan = [];
    renderDetailPengajuan();

    document.getElementById("tanggalPengajuan").value =
        new Date().toISOString().split("T")[0];

    const user = getCurrentUser();
    document.getElementById("namaPengaju").value = user.nama || "";

    document.getElementById("keteranganPengajuan").value = "";
    document.getElementById("qtyPengajuan").value = "";
    document.getElementById("noPengajuan").value = "Auto Generate";

    if (modalPengajuan) modalPengajuan.show();
});

document.addEventListener("click", async function (e) {

    if (!e.target.closest("#btnSimpanPengajuan")) return;

    if (detailPengajuan.length === 0) {
        Swal.fire("Peringatan", "Tambahkan minimal 1 barang.", "warning");
        return;
    }

    const body = {
        tanggal: document.getElementById("tanggalPengajuan").value,
        user: document.getElementById("namaPengaju").value.trim(),
        keterangan: document.getElementById("keteranganPengajuan").value.trim(),
        detail: detailPengajuan
    };

    if (!body.user) {
        Swal.fire("Peringatan", "Nama pengaju wajib diisi.", "warning");
        return;
    }

    try {
        const res = await apiRequest("/pengajuan", "POST", body);

        if (!res.success) {
            Swal.fire("Error", res.message || "Gagal menyimpan.", "error");
            return;
        }

        await Swal.fire({
            icon: "success",
            title: "Berhasil",
            text: (res.message || "Pengajuan tersimpan.") +
                (res.noRequest ? " (" + res.noRequest + ")" : ""),
            timer: 1500,
            showConfirmButton: false
        });

        modalPengajuan && modalPengajuan.hide();
        loadPengajuan();

    } catch (err) {
        console.log(err);
        Swal.fire("Error", "Gagal menyimpan pengajuan.", "error");
    }
});

document.addEventListener("click", async function (e) {

    const btn = e.target.closest(".btn-delete-pengajuan");
    if (!btn) return;

    const id = btn.dataset.id;

    const konfirmasi = await Swal.fire({
        title: "Hapus Pengajuan?",
        text: "Header dan detail pengajuan akan dihapus.",
        icon: "warning",
        showCancelButton: true,
        confirmButtonText: "Ya",
        cancelButtonText: "Batal"
    });

    if (!konfirmasi.isConfirmed) return;

    try {
        const res = await apiRequest("/pengajuan/" + id, "DELETE");

        if (!res.success) {
            Swal.fire("Error", res.message || "Gagal menghapus.", "error");
            return;
        }

        Swal.fire({
            icon: "success",
            title: "Berhasil",
            text: res.message,
            timer: 1200,
            showConfirmButton: false
        });

        loadPengajuan();

    } catch (err) {
        console.log(err);
        Swal.fire("Error", "Gagal menghapus pengajuan.", "error");
    }
});

document.addEventListener("input", function (e) {

    if (e.target.id !== "searchPengajuan") return;

    const keyword = (e.target.value || "").toLowerCase().trim();

    const filtered = pengajuan.filter(item =>
        (item.NO_REQUEST || "").toLowerCase().includes(keyword) ||
        (item.USER || "").toLowerCase().includes(keyword) ||
        (item.STATUS || "").toLowerCase().includes(keyword)
    );

    renderPengajuan(filtered);
});

