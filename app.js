/* ==========================================
   BKP e-Request - Main App
   ========================================= */

const pages = {
    dashboard: "pages/dashboard.html",
    barang:    "pages/barang.html",
    pengajuan: "pages/pengajuan.html",
    approval:  "pages/approval.html",
    user:      "pages/user.html"
};

/* ==========================================
   GLOBAL HELPERS
   ========================================= */

function escapeHtml(str) {
    return String(str == null ? "" : str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function getCurrentUser() {
    try {
        return JSON.parse(localStorage.getItem("user")) || {};
    } catch {
        return {};
    }
}

/* ==========================================
   LOAD PAGE
   ========================================= */

async function loadPage(page) {

    const path = pages[page];
    if (!path) return;

    try {

        const response = await fetch(path);
        if (!response.ok) throw new Error("HTTP " + response.status);

        const html = await response.text();
        document.getElementById("content").innerHTML = html;

        const titleEl = document.getElementById("pageTitle");
        if (titleEl) {
            titleEl.innerHTML = page.charAt(0).toUpperCase() + page.slice(1);
        }

        const fnMap = {
            barang:    initBarang,
            user:      initUser,
            pengajuan: initPengajuan,
            approval:  initApproval,
            dashboard: updateDashboard
        };

        const fn = fnMap[page];
        if (typeof fn === "function") {
            if (page === "approval") {
                fn();
            } else {
                setTimeout(fn, 50);
            }
        }

    } catch (err) {
        console.error(err);
        document.getElementById("content").innerHTML = `
            <div class="alert alert-danger">
                Gagal memuat halaman: ${escapeHtml(err.message)}
            </div>`;
    }
}

/* ==========================================
   DASHBOARD
   ========================================= */

async function updateDashboard() {

    try {

        const json = await apiRequest("/dashboard", "GET");
        if (!json.success) return;

        const data = Array.isArray(json.data) ? json.data : [];

        setText("dashTotalPengajuan", data.length);
        setText("dashPending",
            data.filter(x =>
                x.STATUS === "MENUNGGU_MANAGER" ||
                x.STATUS === "MENUNGGU_OWNER"
            ).length
        );
        setText("dashApprove",
            data.filter(x => x.STATUS === "DISETUJUI").length
        );
        setText("dashReject",
            data.filter(x => x.STATUS === "DITOLAK").length
        );

        await loadActivityFeed();

    } catch (err) {
        console.error(err);
    }
}

async function loadActivityFeed() {

    const tbody = document.getElementById("activityBody");
    if (!tbody) return;

    try {
        const json = await apiRequest("/activity", "GET");

        if (!json.success || !Array.isArray(json.data) || json.data.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="2" class="text-center text-secondary">
                        Belum ada aktivitas.
                    </td>
                </tr>`;
            return;
        }

        tbody.innerHTML = "";
        json.data.forEach(item => {
            tbody.innerHTML += `
                <tr>
                    <td>${escapeHtml(item.WAKTU)}</td>
                    <td>
                        <b>${escapeHtml(item.USER)}</b>
                        — ${escapeHtml(item.AKTIVITAS)}
                        ${item.KETERANGAN ? "(" + escapeHtml(item.KETERANGAN) + ")" : ""}
                    </td>
                </tr>`;
        });

    } catch (err) {
        console.error(err);
    }
}

function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.innerHTML = String(val);
}

/* ==========================================
   SIDEBAR
   ========================================= */

document.addEventListener("click", function (e) {

    const li = e.target.closest(".sidebar li");
    if (!li) return;

    if (li.id === "menuLogout") {
        localStorage.removeItem("user");
        location.reload();
        return;
    }

    document.querySelectorAll(".sidebar li")
        .forEach(i => i.classList.remove("active"));
    li.classList.add("active");

    const page = li.dataset.page;
    if (page) loadPage(page);
});

/* ==========================================
   ROLE-BASED MENU
   ========================================= */

function applyRoleMenu() {

    const user = getCurrentUser();
    if (!user || !user.role) return;

    const menu = {
        menuDashboard: "",
        menuBarang:    "",
        menuPengajuan: "",
        menuApproval:  "",
        menuUser:      ""
    };

    switch (user.role) {
        case "Admin":
            break;
        case "Pengaju":
            menu.menuBarang   = "none";
            menu.menuApproval = "none";
            menu.menuUser     = "none";
            break;
        case "Manager":
        case "Owner":
            menu.menuBarang    = "none";
            menu.menuPengajuan = "none";
            menu.menuUser      = "none";
            break;
    }

    Object.keys(menu).forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = menu[id];
    });
}

/* ==========================================
   START APP
   ========================================= */

window.addEventListener("load", function () {

    const raw = localStorage.getItem("user");

    if (raw) {

        let data;
        try { data = JSON.parse(raw); } catch { data = null; }

        if (data && data.role) {

            setText("username", data.nama || "");
            document.getElementById("loginOverlay").style.display = "none";
            document.getElementById("app").style.display = "flex";

            applyRoleMenu();

            switch (data.role) {
                case "Admin":    loadPage("dashboard"); break;
                case "Pengaju":  loadPage("pengajuan");  break;
                case "Manager":
                case "Owner":    loadPage("approval");   break;
                default:         loadPage("dashboard");
            }

            return;
        }
    }

    document.getElementById("loginOverlay").style.display = "flex";
    document.getElementById("app").style.display = "none";
});

