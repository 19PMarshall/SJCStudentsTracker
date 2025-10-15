// @ts-nocheck
(function () {
  const API_BASE = "http://127.0.0.1:3000";
  const _token = localStorage.getItem("token");
  const _username = localStorage.getItem("username");
  if (!_token) { window.location.href = "login.html"; return; }

  console.log("app.js loaded, API_BASE =", API_BASE, "username =", _username);

  const userLabel = document.getElementById("userLabel");
  if (userLabel && _username) userLabel.textContent = `Welcome, ${_username}`;

  const TYPES = {
    assembly: "Led an assembly",
    "student-leader": "Student leader",
    trip: "Trip",
    "house-event": "House Event",
    council: "Student council",
    "sports-day": "Sports Day",
    club: "Club attendance",
  };
  const THRESHOLDS = { bronze: 10, silver: 30, gold: 60 };

  const qs = (sel) => document.querySelector(sel);
  const qsa = (sel) => Array.from(document.querySelectorAll(sel));
  const tabs = qsa("#tabs button");
  const form = qs("#entryForm");
  const entriesList = qs("#entries");
  const totalPointsEl = qs("#totalPoints");
  const badgeEl = qs("#badge");
  const difficultyRow = qs("#difficultyRow");
  const clubRow = qs("#clubRow");
  const addStampBtn = qs("#addStampBtn");

  window.state = { items: [] };
  let currentBadge = "None";

  function showNotification(msg, type = "info") {
    const c = document.getElementById("notification-container");
    if (!c) return;
    const n = document.createElement("div");
    n.className = "notification " + type;
    n.innerHTML = msg;
    c.appendChild(n);
    setTimeout(() => {
      n.style.opacity = "0";
      n.style.transition = "opacity .5s";
      setTimeout(() => n.remove(), 500);
    }, 3000);
  }

  function calculatePoints(type, difficulty, stamps = 0) {
    if (type === "club") return stamps;
    switch (difficulty) {
      case "easy": return 5;
      case "medium": return 10;
      case "hard": return 20;
      default: return 5;
    }
  }

  load();

  tabs.forEach((btn) =>
    btn.addEventListener("click", () => {
      tabs.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      onTypeChange(btn.dataset.type);
      clearForm();
    })
  );

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const rawId =
      data.get("id") ||
      Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    const type = qsa("#tabs button").find((b) =>
      b.classList.contains("active")
    ).dataset.type;

    const difficulty = data.get("difficulty");
    const stamps = type === "club" ? Number(data.get("stamps") || 0) : 0;

    const item = {
      id: rawId,
      type,
      date: data.get("date"),
      title: data.get("title"),
      description: data.get("description"),
      gained: data.get("gained"),
      points: calculatePoints(type, difficulty, stamps),
      clubName: data.get("clubName") || null,
      stamps,
      created: new Date().toISOString(),
    };

    console.log("Saving entry:", item);
    try {
      const res = await fetch(`${API_BASE}/entries`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + _token,
        },
        body: JSON.stringify(item),
      });
      const result = await res.json();
      console.log("Save entry response:", result);
      if (!res.ok) throw new Error(result.error || "Failed to save entry");
      showNotification("Entry saved ✅", "success");
      clearForm();
      await load();
    } catch (err) {
      console.error("Save entry error:", err.message);
      let msg = "Network error. Please try again.";
      if (!navigator.onLine) msg = "You appear offline.";
      else msg += " (Ensure backend server is running at http://127.0.0.1:3000)";
      showNotification(msg, "error");
    }
  });

  addStampBtn?.addEventListener("click", () => {
    const stamps = form.querySelector("[name='stamps']");
    stamps.value = Number(stamps.value || 0) + 1;
  });
  qs("#clearForm")?.addEventListener("click", clearForm);

  function onTypeChange(t) {
    if (t === "club") {
      difficultyRow.style.display = "none";
      clubRow.style.display = "block";
    } else {
      difficultyRow.style.display = "flex";
      clubRow.style.display = "none";
    }
  }

  function render() {
    const total = state.items.reduce((s, i) => s + Number(i.points || 0), 0);
    if (totalPointsEl) totalPointsEl.textContent = String(total);

    const newBadge = getBadge(total);
    if (badgeEl) badgeEl.textContent = newBadge;

    if (newBadge !== currentBadge) {
      if (newBadge !== "None") {
        showNotification(`🎉 You have now earned a ${formatBadge(newBadge)} badge!`, "success");
      }
      currentBadge = newBadge;

      const navBadge = document.getElementById("navBadge");
      if (navBadge) navBadge.innerHTML = formatBadge(newBadge);
    }

    if (entriesList) entriesList.innerHTML = "";
    state.items.forEach((item) => {
      const li = document.createElement("li");
      li.className = "entry";
      li.innerHTML = `
        <div><strong>${escape(item.title)}</strong>
          <span class="meta">(${TYPES[item.type]}) - ${item.date || ""} - ${item.points}pt</span>
        </div>
        <div>${item.clubName ? "<em>" + escape(item.clubName) + "</em>" : ""} ${escape(item.description || "")}</div>
        <div style="font-style:italic;font-size:13px;color:#334155">Gained: ${escape(item.gained || "")}</div>`;
      const actions = document.createElement("div");
      actions.className = "actions";
      const edit = document.createElement("button");
      edit.className = "btn";
      edit.textContent = "Edit";
      const del = document.createElement("button");
      del.className = "btn danger";
      del.textContent = "Delete";

      edit.addEventListener("click", () => populateForm(item));
      del.addEventListener("click", async () => {
        if (confirm("Delete entry?")) {
          console.log("Deleting entry:", item.id);
          try {
            const res = await fetch(`${API_BASE}/entries/${item.id}`, {
              method: "DELETE",
              headers: { Authorization: "Bearer " + _token },
            });
            if (!res.ok) throw new Error(await res.text());
            await load();
          } catch (err) {
            console.error("Delete entry error:", err.message);
            showNotification("Failed to delete entry", "error");
          }
        }
      });
      actions.append(edit, del);
      li.append(actions);
      entriesList.append(li);
    });
    const ec = document.getElementById("entriesCount");
    if (ec) ec.textContent = state.items.length;
  }

  function populateForm(i) {
    const tb = qsa("#tabs button").find((b) => b.dataset.type === i.type);
    if (tb) {
      tabs.forEach((b) => b.classList.remove("active"));
      tb.classList.add("active");
      onTypeChange(i.type);
    }
    form.id.value = i.id.split("_")[1] || i.id;
    form.date.value = i.date || "";
    form.title.value = i.title || "";
    form.description.value = i.description || "";
    form.gained.value = i.gained || "";
    if (i.type === "club") {
      form.clubName.value = i.clubName || "";
      form.stamps.value = i.stamps || 0;
    } else {
      form.difficulty.value = i.difficulty || "easy";
    }
  }

  function clearForm() {
    form.reset();
    form.id.value = "";
    form.difficulty.value = "easy";
    form.stamps.value = 0;
  }

  async function load() {
    console.log("Loading entries with token:", _token.slice(0, 10) + "...");
    try {
      const res = await fetch(`${API_BASE}/entries`, {
        headers: { Authorization: "Bearer " + _token },
      });
      const text = await res.text();
      console.log("Load entries response:", text);
      if (!res.ok) throw new Error(JSON.parse(text).error || "Failed to load entries");
      const data = JSON.parse(text);
      state.items = Array.isArray(data) ? data : [];
      render();
    } catch (err) {
      console.error("Load entries error:", err.message);
      let msg = "Network error. Please try again.";
      if (!navigator.onLine) msg = "You appear offline.";
      else msg += " (Ensure backend server is running at http://127.0.0.1:3000)";
      showNotification(msg, "error");
      state.items = [];
      render();
    }
  }

  function getBadge(t) {
    if (t >= THRESHOLDS.gold) return "Gold";
    if (t >= THRESHOLDS.silver) return "Silver";
    if (t >= THRESHOLDS.bronze) return "Bronze";
    return "None";
  }

  function escape(s = "") {
    return String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  function triggerDownload(u, f) {
    const l = document.createElement("a");
    l.href = u;
    l.download = f;
    document.body.appendChild(l);
    l.click();
    l.remove();
  }

  window.downloadPDF = () =>
    triggerDownload(`${API_BASE}/export/pdf?token=${_token}`, "entries.pdf");
  window.downloadExcel = () =>
    triggerDownload(`${API_BASE}/export/excel?token=${_token}`, "entries.xlsx");

  if (tabs.length) onTypeChange("assembly");

  function formatBadge(b) {
    switch (b) {
      case "Bronze": return "🥉 Bronze";
      case "Silver": return "🥈 Silver";
      case "Gold": return "🥇 Gold";
      default: return "(None)";
    }
  }
})();

window.logout = function () {
  localStorage.removeItem("token");
  localStorage.removeItem("username");
  if (typeof state !== "undefined") {
    state.items = [];
    const e = document.getElementById("entries");
    if (e) e.innerHTML = "";
  }
  localStorage.setItem("loggedOut", "true");
  window.location.href = "login.html";
};