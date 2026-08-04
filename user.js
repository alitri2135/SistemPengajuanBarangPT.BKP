// =====================================
// MASTER USER
// =====================================

let users = [];
let modalUser = null;
let editUserId = null;

function initUser() {
    const modal = document.getElementById("userModal");
    if (!modal) return;

    modalUser = new bootstrap.Modal(modal);
    loadUser();
}

async function loadUser() {

    try {
        const json = await apiRequest("/users", "GET");

        if (!json.success) {
            Swal.fire("Error", json.message || "Gagal memuat user.", "error");
            return;
        }

        users = Array.isArray(json.data) ? json.data : [];
        renderUser(users);

    } catch (err) {
        console.error(err);
        Swal.fire("Error", "Gagal mengambil data user.", "error");
    }
}

function renderUser(list) {

    const tbody = document.getElementById("userBody");
    if (!tbody) return;

    tbody.innerHTML = "";

    if (!list || list.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5" class="text-center py-4 text-secondary">
                    Belum ada data user.
                </td>
            </tr>`;
        const info = document.getElementById("infoUser");
        if (info) info.innerHTML = "0 Data";
        return;
    }

    list.forEach(item => {
        tbody.innerHTML += `
            <tr>
                <td>${escapeHtml(item.NAMA)}</td>
                <td>${escapeHtml(item.USERNAME)}</td>
                <td>${escapeHtml(item.ROLE)}</td>
                <td>
                    <span class="badge ${item.STATUS === "ACTIVE" ? "bg-success" : "bg-danger"}">
                        ${escapeHtml(item.STATUS)}
                    </span>
                </td>
                <td>
                    <button class="btn btn-warning btn-sm btn-edit-user" data-id="${escapeHtml(item.ID)}">
                        <i class="bi bi-pencil"></i>
                    </button>
                    <button class="btn btn-danger btn-sm btn-delete-user" data-id="${escapeHtml(item.ID)}">
                        <i class="bi bi-trash"></i>
                    </button>
                </td>
            </tr>`;
    });

    const info = document.getElementById("infoUser");
    if (info) info.innerHTML = list.length + " Data";
}

// =====================================
// SEARCH
// =====================================

document.addEventListener("input", function (e) {

    if (e.target.id !== "searchUser") return;

    const keyword = (e.target.value || "").toLowerCase().trim();

    const filtered = users.filter(item =>
        (item.NAMA || "").toLowerCase().includes(keyword) ||
        (item.USERNAME || "").toLowerCase().includes(keyword) ||
        (item.ROLE || "").toLowerCase().includes(keyword)
    );

    renderUser(filtered);
});

// =====================================
// TAMBAH USER
// =====================================

document.addEventListener("click", function (e) {

    if (!e.target.closest("#btnTambahUser")) return;

    editUserId = null;

    document.getElementById("namaUser").value = "";
    document.getElementById("usernameUser").value = "";
    document.getElementById("passwordUser").value = "";
    document.getElementById("roleUser").value = "Pengaju";
    document.getElementById("statusUser").value = "Aktif";

    const title = document.querySelector("#userModal .modal-title");
    if (title) title.innerHTML = "Tambah User";

    modalUser && modalUser.show();
});

// =====================================
// SIMPAN USER
// =====================================

document.addEventListener("click", async function (e) {

    if (!e.target.closest("#btnSimpanUser")) return;

    const statusDropdown = document.getElementById("statusUser").value;

    const body = {
        nama: document.getElementById("namaUser").value.trim(),
        username: document.getElementById("usernameUser").value.trim(),
        role: document.getElementById("roleUser").value,
        status: statusDropdown === "Aktif" ? "ACTIVE" : "INACTIVE"
    };

    const password = document.getElementById("passwordUser").value;
    if (password && password.trim() !== "") {
        body.password = password;
    } else if (editUserId == null) {
        body.password = "";
    }

    if (!body.nama || !body.username || (!body.password && editUserId == null)) {
        Swal.fire("Peringatan", "Semua field wajib diisi.", "warning");
        return;
    }

    try {

        let res;
        if (editUserId == null) {
            res = await apiRequest("/users", "POST", body);
        } else {
            res = await apiRequest("/users/" + editUserId, "PUT", body);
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

        modalUser && modalUser.hide();
        editUserId = null;
        loadUser();

    } catch (err) {
        console.error(err);
        Swal.fire("Error", "Gagal menyimpan user.", "error");
    }
});

// =====================================
// EDIT USER
// =====================================

document.addEventListener("click", function (e) {

    const btn = e.target.closest(".btn-edit-user");
    if (!btn) return;

    editUserId = btn.dataset.id;
    const user = users.find(item => item.ID === editUserId);
    if (!user) return;

    document.getElementById("namaUser").value = user.NAMA || "";
    document.getElementById("usernameUser").value = user.USERNAME || "";
    document.getElementById("passwordUser").value = "";
    document.getElementById("roleUser").value = user.ROLE || "Pengaju";
    document.getElementById("statusUser").value =
        user.STATUS === "ACTIVE" ? "Aktif" : "Nonaktif";

    const title = document.querySelector("#userModal .modal-title");
    if (title) title.innerHTML = "Edit User";

    modalUser && modalUser.show();
});

// =====================================
// HAPUS USER
// =====================================

document.addEventListener("click", async function (e) {

    const btn = e.target.closest(".btn-delete-user");
    if (!btn) return;

    const id = btn.dataset.id;

    const konfirmasi = await Swal.fire({
        title: "Hapus User?",
        text: "Data yang dihapus tidak dapat dikembalikan.",
        icon: "warning",
        showCancelButton: true,
        confirmButtonText: "Ya",
        cancelButtonText: "Batal"
    });

    if (!konfirmasi.isConfirmed) return;

    try {
        const res = await apiRequest("/users/" + id, "DELETE");

        if (!res.success) {
            Swal.fire("Error", res.message || "Gagal menghapus user.", "error");
            return;
        }

        Swal.fire({
            icon: "success",
            title: "Berhasil",
            text: res.message,
            timer: 1200,
            showConfirmButton: false
        });

        loadUser();

    } catch (err) {
        console.error(err);
        Swal.fire("Error", "Gagal menghapus user.", "error");
    }
});

