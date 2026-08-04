// =====================================
// MASTER BARANG
// =====================================

let barang = [];
let barangSearch = [];
let modalBarang = null;
let editId = null;

// =====================================
// INIT
// =====================================

function initBarang() {

    const modal = document.getElementById("barangModal");
    if (!modal) return;

    modalBarang = new bootstrap.Modal(modal);

    loadDropdown();
    loadBarang();
}

async function loadBarang() {

    try {
        const json = await apiRequest("/barang", "GET");

        if (!json.success) {
            Swal.fire("Error", json.message || "Gagal memuat barang.", "error");
            return;
        }

        barang = Array.isArray(json.data) ? json.data : [];
        barangSearch = barang.slice();
        renderBarang(barangSearch);

    } catch (err) {
        console.error(err);
        Swal.fire("Error", "Gagal mengambil data barang.", "error");
    }
}

// =====================================
// DROPDOWN
// =====================================

const kategoriList = [
    "Oli", "Sparepart", "Tools", "Elektrikal",
    "Ban & Velg", "Body", "Consumable", "Lainnya"
];

const satuanList = [
    "Pcs", "Unit", "Liter", "Meter", "Kg", "Box", "Set"
];

function loadDropdown() {

    const kategori = document.getElementById("kategoriBarang");
    const satuan = document.getElementById("satuanBarang");

    if (kategori) {
        kategori.innerHTML = "";
        kategoriList.forEach(item => {
            kategori.innerHTML +=
                `<option value="${escapeHtml(item)}">${escapeHtml(item)}</option>`;
        });
    }

    if (satuan) {
        satuan.innerHTML = "";
        satuanList.forEach(item => {
            satuan.innerHTML +=
                `<option value="${escapeHtml(item)}">${escapeHtml(item)}</option>`;
        });
    }
}

// =====================================
// GENERATE KODE
// =====================================

function generateKodeBarang() {

    if (!barang || barang.length === 0) return "BR0001";

    const nums = barang.map(item => {
        const k = (item.KODE || "BR0000").replace(/[^0-9]/g, "");
        return parseInt(k, 10) || 0;
    });

    const next = (nums.length ? Math.max.apply(null, nums) : 0) + 1;
    return "BR" + String(next).padStart(4, "0");
}

// =====================================
// RENDER TABLE
// =====================================

function renderBarang(list) {

    const tbody = document.getElementById("barangBody");
    if (!tbody) return;

    tbody.innerHTML = "";

    if (!list || list.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="text-center py-4 text-secondary">
                    Data tidak ditemukan.
                </td>
            </tr>`;
        const info = document.getElementById("infoBarang");
        if (info) info.innerHTML = "0 Data";
        return;
    }

    list.forEach(item => {
        tbody.innerHTML += `
            <tr>
                <td>${escapeHtml(item.KODE)}</td>
                <td>${escapeHtml(item.NAMA)}</td>
                <td>${escapeHtml(item.KATEGORI)}</td>
                <td>${escapeHtml(item.SATUAN)}</td>
                <td>${escapeHtml(item.STOK)}</td>
                <td>
                    <span class="badge ${item.STATUS === "ACTIVE" ? "bg-success" : "bg-danger"}">
                        ${escapeHtml(item.STATUS)}
                    </span>
                </td>
                <td>
                    <button class="btn btn-warning btn-sm btn-edit" data-id="${escapeHtml(item.ID)}">
                        <i class="bi bi-pencil"></i>
                    </button>
                    <button class="btn btn-danger btn-sm btn-delete" data-id="${escapeHtml(item.ID)}">
                        <i class="bi bi-trash"></i>
                    </button>
                </td>
            </tr>`;
    });

    const info = document.getElementById("infoBarang");
    if (info) info.innerHTML = list.length + " Data";
}

// =====================================
// TOMBOL TAMBAH
// =====================================

document.addEventListener("click", function (e) {

    if (!e.target.closest("#btnTambahBarang")) return;

    editId = null;

    document.getElementById("kodeBarang").value = generateKodeBarang();
    document.getElementById("namaBarang").value = "";
    document.getElementById("kategoriBarang").selectedIndex = 0;
    document.getElementById("satuanBarang").selectedIndex = 0;
    document.getElementById("stokBarang").value = 0;
    document.getElementById("statusBarang").value = "ACTIVE";

    const title = document.querySelector("#barangModal .modal-title");
    if (title) title.innerHTML = "Tambah Barang";

    modalBarang && modalBarang.show();
});

// =====================================
// SIMPAN BARANG
// =====================================

document.addEventListener("click", async function (e) {

    if (!e.target.closest("#btnSimpanBarang")) return;

    const user = getCurrentUser();

    const body = {
        kode: document.getElementById("kodeBarang").value,
        nama: document.getElementById("namaBarang").value.trim(),
        kategori: document.getElementById("kategoriBarang").value,
        satuan: document.getElementById("satuanBarang").value,
        stok: Number(document.getElementById("stokBarang").value || 0),
        status: document.getElementById("statusBarang").value,
        namaUser: user.nama || "SYSTEM"
    };

    if (!body.nama) {
        Swal.fire("Peringatan", "Nama barang wajib diisi.", "warning");
        return;
    }

    try {

        let res;
        if (editId == null) {
            res = await apiRequest("/barang", "POST", body);
        } else {
            res = await apiRequest("/barang/" + editId, "PUT", body);
        }

        if (!res.success) {
            Swal.fire("Error", res.message || "Gagal menyimpan.", "error");
            return;
        }

        Swal.fire({
            icon: "success",
            title: "Berhasil",
            text: res.message,
            timer: 1200,
            showConfirmButton: false
        });

        modalBarang && modalBarang.hide();
        editId = null;
        loadBarang();

    } catch (err) {
        console.error(err);
        Swal.fire("Error", "Gagal menyimpan data.", "error");
    }
});

// =====================================
// EDIT BARANG
// =====================================

document.addEventListener("click", function (e) {

    const btn = e.target.closest(".btn-edit");
    if (!btn) return;

    editId = btn.dataset.id;
    const data = barang.find(item => item.ID === editId);
    if (!data) return;

    document.getElementById("kodeBarang").value = data.KODE || "";
    document.getElementById("namaBarang").value = data.NAMA || "";
    document.getElementById("kategoriBarang").value = data.KATEGORI || "";
    document.getElementById("satuanBarang").value = data.SATUAN || "";
    document.getElementById("stokBarang").value = data.STOK || 0;
    document.getElementById("statusBarang").value = data.STATUS || "ACTIVE";

    const title = document.querySelector("#barangModal .modal-title");
    if (title) title.innerHTML = "Edit Barang";

    modalBarang && modalBarang.show();
});

// =====================================
// HAPUS BARANG
// =====================================

document.addEventListener("click", async function (e) {

    const btn = e.target.closest(".btn-delete");
    if (!btn) return;

    const id = btn.dataset.id;

    const result = await Swal.fire({
        title: "Hapus Barang?",
        text: "Data yang dihapus tidak dapat dikembalikan.",
        icon: "warning",
        showCancelButton: true,
        confirmButtonText: "Ya, Hapus",
        cancelButtonText: "Batal"
    });

    if (!result.isConfirmed) return;

    try {
        const user = getCurrentUser();
        const res = await apiRequest("/barang/" + id, "DELETE",
            { namaUser: user.nama || "SYSTEM" });

        Swal.fire({
            icon: res.success ? "success" : "error",
            title: res.success ? "Berhasil" : "Gagal",
            text: res.message,
            timer: 1200,
            showConfirmButton: false
        });

        if (res.success) loadBarang();

    } catch (err) {
        console.error(err);
        Swal.fire("Error", "Gagal menghapus barang.", "error");
    }
});

// =====================================
// SEARCH
// =====================================

document.addEventListener("input", function (e) {

    if (e.target.id !== "searchBarang") return;

    const keyword = (e.target.value || "").toLowerCase().trim();

    barangSearch = barang.filter(item =>
        (item.KODE || "").toLowerCase().includes(keyword) ||
        (item.NAMA || "").toLowerCase().includes(keyword) ||
        (item.KATEGORI || "").toLowerCase().includes(keyword)
    );

    renderBarang(barangSearch);
});

