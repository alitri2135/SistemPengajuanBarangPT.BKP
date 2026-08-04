async function login() {

    const username = document.getElementById("loginUsername").value.trim();
    const password = document.getElementById("loginPassword").value;

    if (!username || !password) {
        Swal.fire("Error", "Username dan Password wajib diisi", "error");
        return;
    }

    try {

        const res = await apiRequest("/login", "POST", { username, password });

        if (!res.success) {
            Swal.fire("Login Gagal", res.message || "Username atau password salah", "error");
            return;
        }

        if (!res.user || !res.user.role) {
            Swal.fire("Error", "Respons server tidak valid.", "error");
            return;
        }

        localStorage.setItem("user", JSON.stringify(res.user));

        document.getElementById("loginOverlay").style.display = "none";
        document.getElementById("app").style.display = "flex";
        document.getElementById("username").innerHTML = res.user.nama || "";

        applyRoleMenu();

        switch (res.user.role) {
            case "Admin":    loadPage("dashboard"); break;
            case "Pengaju":  loadPage("pengajuan");  break;
            case "Manager":
            case "Owner":    loadPage("approval");   break;
            default:         loadPage("dashboard");
        }

    } catch (err) {
        console.error(err);
        Swal.fire("Error", "Tidak dapat terhubung ke server.", "error");
    }
}

