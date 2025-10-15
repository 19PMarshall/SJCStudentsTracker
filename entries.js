// Debugging entries loader (replace existing entries.js with this)
const API_BASE = "http://127.0.0.1:3000";
console.log("entries.js loaded — API_BASE =", API_BASE);

function showNotification(msg, isError = false) {
  let c = document.getElementById("notification-container");
  if (!c) {
    c = document.createElement("div");
    c.id = "notification-container";
    document.body.insertBefore(c, document.body.firstChild);
  }
  c.innerHTML = `<div class="${isError ? "error" : "info"}">${msg}</div>`;
  console.log("NOTIFICATION:", msg);
}

function renderEntries(entries) {
  const tbody = document.querySelector("#entriesTable tbody");
  if (!tbody) {
    // create simple table if missing
    const main = document.querySelector("main") || document.body;
    const section = document.createElement("section");
    section.innerHTML = `
      <h2>All Entries</h2>
      <table id="entriesTable" style="width:100%;border-collapse:collapse;">
        <thead><tr><th>Date</th><th>Type</th><th>Title</th><th>Description</th><th>Gained</th><th>Points</th></tr></thead>
        <tbody></tbody>
      </table>
    `;
    main.appendChild(section);
  }
  const tb = document.querySelector("#entriesTable tbody");
  tb.innerHTML = "";
  if (!entries || entries.length === 0) {
    tb.innerHTML = `<tr><td colspan="6" style="text-align:center;color:#666;">No entries found</td></tr>`;
    return;
  }
  entries.forEach(e => {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${e.date||""}</td><td>${e.type||""}</td><td>${e.title||""}</td><td>${e.description||""}</td><td>${e.gained||""}</td><td>${e.points||""}</td>`;
    tb.appendChild(tr);
  });
}

async function loadEntries() {
  const token = localStorage.getItem("token");
  if (!token) {
    showNotification("Not logged in — redirecting to login", true);
    setTimeout(() => location.href = "login.html", 700);
    return;
  }

  const url = API_BASE + "/entries";
  console.log("Fetching entries from:", url, "with token:", token ? (token.slice(0,10) + "...") : "(none)");

  try {
    const res = await fetch(url, {
      headers: { Authorization: "Bearer " + token },
    });

    console.log("Fetch response status:", res.status, res.statusText);
    const text = await res.text();
    console.log("Fetch raw body:", text);

    if (!res.ok) {
      // try parse JSON if possible
      let body = text;
      try { body = JSON.parse(text); } catch {}
      showNotification(`Server error ${res.status}: ${JSON.stringify(body)}`, true);
      renderEntries([]);
      return;
    }

    let data;
    try { data = JSON.parse(text); } catch (e) { data = []; }
    renderEntries(Array.isArray(data) ? data : []);
    showNotification("Entries loaded");
  } catch (err) {
    console.error("Fetch error:", err);
    let msg = "Network error. Please try again.";
    if (!navigator.onLine) msg = "You appear offline.";
    else msg += " (Check server running, API_BASE, CORS, or token.)";
    showNotification(msg + " See console for details.", true);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  loadEntries();
});
