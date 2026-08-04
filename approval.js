// =====================================
// APPROVAL
// =====================================

let approval = [];
let modalApproval = null;
let selectedApproval = null;

async function initApproval() {

    const modal = document.getElementById("approvalModal");
    if (!modal) return;

    modalApproval = new bootstrap.Modal(modal);
    await loadApproval();
}

async function loadApproval() {

    try {
        const user = getCurrentUser();

        let url;
        switch (user.role) {
            case "Admin":   url = "/approval/all";     break;
            case "Manager": url = "/approval/manager"; break;
            case "Owner":   url = "/approval/owner";   break;
            default:
                approval = [];
                renderApproval(approval);
                renderStatApproval();
                return;
        }

        const json = await apiRequest(url, "GET");

        approval = (json.success && Array.isArray(json.data)) ? json.data : [];

        renderApproval(approval);
        renderStatApproval();

    } catch (err) {
        console.log(err);
        approval = [];
        renderApproval(approval);
        renderStatApproval();
    }
}

function renderApproval(list) {

    const tbody = document.getElementById("approvalBody");
    if (!tbody) return;

    tbody.innerHTML = "";

    if (!list || list.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="text-center py-4 text-secondary">
                    Belum ada data approval.
                </td>
            </tr>`;
        const info = document.getElementById("infoApproval");
        if (info) info.innerHTML = "0 Data";
        return;
    }

    list.forEach((item, index) => {

        let badge = "bg-warning";
        if (item.STATUS === "DISETUJUI")       badge = "bg-success";
        else if (item.STATUS === "DITOLAK")    badge = "bg-danger";
        else if (item.STATUS === "MENUNGGU_OWNER") badge = "bg-info";

        tbody.innerHTML += `
            <tr>
                <td>${index + 1}</td>
                <td>${escapeHtml(item.NO_REQUEST)}</td>
                <td>${escapeHtml(item.TANGGAL)}</td>
                <td>${escapeHtml(item.USER)}</td>
                <td>${escapeHtml(item.TOTAL_ITEM)}</td>
                <td><span class="badge ${badge}">${escapeHtml(item.STATUS)}</span></td>
                <td>
                    <button class="btn btn-primary btn-sm btn-detail-approval" data-id="${escapeHtml(item.ID)}">
                        Detail
                    </button>
                </td>
            </tr>`;
    });

    const info = document.getElementById("infoApproval");
    if (info) info.innerHTML = list.length + " Data";
}

function renderStatApproval() {

    const set = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = String(val);
    };

    set("statApproval1",
        approval.filter(x => x.STATUS === "MENUNGGU_MANAGER").length);
    set("statApproval2",
        approval.filter(x => x.STATUS === "MENUNGGU_OWNER").length);
    set("statApprove",
        approval.filter(x => x.STATUS === "DISETUJUI").length);
    set("statReject",
        approval.filter(x => x.STATUS === "DITOLAK").length);
}

// =====================================
// DETAIL APPROVAL → OPEN MODAL
// =====================================

document.addEventListener("click", async function (e) {

    const btn = e.target.closest(".btn-detail-approval");
    if (!btn) return;

    const id = btn.dataset.id;
    if (!id) return;

    try {
        const json = await apiRequest("/approval/detail/" + id, "GET");

        if (!json.success) {
            Swal.fire("Error", json.message || "Gagal memuat detail.", "error");
            return;
        }

        selectedApproval = json.header;

        const detailEl = document.getElementById("approvalDetail");
        if (detailEl) {
            detailEl.innerHTML = `
                <div class="row">
                    <div class="col-md-4 mb-2">
                        <b>No Pengajuan</b><br>
                        ${escapeHtml(json.header.NO_REQUEST)}
                    </div>
                    <div class="col-md-4 mb-2">
                        <b>Pengaju</b><br>
                        ${escapeHtml(json.header.USER)}
                    </div>
                    <div class="col-md-4 mb-2">
                        <b>Status</b><br>
                        ${escapeHtml(json.header.STATUS)}
                    </div>
                </div>`;
        }

        const tbody = document.getElementById("approvalDetailBody");
        if (tbody) {
            tbody.innerHTML = "";
            (json.detail || []).forEach((item, index) => {
                tbody.innerHTML += `
                    <tr>
                        <td>${index + 1}</td>
                        <td>-</td>
                        <td>${escapeHtml(item.BARANG)}</td>
                        <td>${escapeHtml(item.QTY)}</td>
                        <td>${escapeHtml(item.SATUAN)}</td>
                    </tr>`;
            });
        }

        updateActionButtons(json.header);
        modalApproval && modalApproval.show();

    } catch (err) {
        console.log(err);
        Swal.fire("Error", "Gagal memuat detail approval.", "error");
    }
});

function updateActionButtons(header) {

    const approveBtn = document.getElementById("btnApprove");
    const rejectBtn  = document.getElementById("btnReject");

    const user = getCurrentUser();
    const role = user.role || "";

    let canAct = false;
    if (role === "Manager" && header.STATUS === "MENUNGGU_MANAGER") canAct = true;
    if (role === "Owner"   && header.STATUS === "MENUNGGU_OWNER")   canAct = true;
    if (role === "Admin") canAct = true;

    if (approveBtn) approveBtn.style.display = canAct ? "" : "none";
    if (rejectBtn)  rejectBtn.style.display  = canAct ? "" : "none";
}

// =====================================
// APPROVE / REJECT (user SELALU fresh dari storage)
// =====================================

async function submitApproval(aksi) {

    if (!selectedApproval || !selectedApproval.ID) {
        Swal.fire("Error", "Tidak ada pengajuan yang dipilih.", "error");
        return;
    }

    const user = getCurrentUser();
    if (!user.nama) {
        Swal.fire("Error", "User tidak valid, silakan login ulang.", "error");
        return;
    }

    try {
        const res = await apiRequest(
            "/approval/" + selectedApproval.ID,
            "PUT",
            { aksi: aksi, user: user.nama }
        );

        if (!res.success) {
            Swal.fire("Error", res.message || "Gagal memproses approval.", "error");
            return;
        }

        Swal.fire("Sukses", res.message, "success");
        modalApproval && modalApproval.hide();
        loadApproval();

    } catch (err) {
        console.log(err);
        Swal.fire("Error", "Gagal memproses approval.", "error");
    }
}

document.addEventListener("click", function (e) {
    if (!e.target.closest("#btnApprove")) return;
    submitApproval("approve");
});

document.addEventListener("click", function (e) {
    if (!e.target.closest("#btnReject")) return;
    submitApproval("reject");
});

