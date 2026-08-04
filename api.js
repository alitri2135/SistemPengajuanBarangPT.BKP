/* ==========================================
   BKP e-Request — Centralized API helper
   ========================================== */

const API_URL = "https://bkp-erequest-production.up.railway.app";

async function apiRequest(path, method = "GET", body = null) {

    const opts = {
        method,
        headers: { "Content-Type": "application/json" }
    };

    if (body !== null && body !== undefined) {
        opts.body = JSON.stringify(body);
    }

    const res = await fetch(API_URL + path, opts);

    let json;
    try {
        json = await res.json();
    } catch (err) {
        throw new Error("Respons server tidak valid (" + res.status + ")");
    }

    if (!res.ok && json.success === undefined) {
        json = { success: false, message: "HTTP " + res.status };
    }

    return json;
}

// Thin wrapper untuk legacy callers (login.js etc)
async function api(action, data = {}) {
    return apiRequest("/" + action, "POST", data);
}

