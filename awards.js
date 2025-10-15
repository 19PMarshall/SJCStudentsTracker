// @ts-nocheck
const API_BASE = "http://127.0.0.1:3000";
const _token = localStorage.getItem("token");
const _username = localStorage.getItem("username");

if (!_token) window.location.href = "login.html";

// Show user
const userLabel = document.getElementById("userLabel");
if (userLabel && _username) userLabel.textContent = `Welcome, ${_username}`;

const totalPointsEl = document.getElementById("totalPoints");
const currentAwardEl = document.getElementById("currentAward");
const awardsList = document.getElementById("awardsList");

const THRESHOLDS = { bronze: 10, silver: 30, gold: 60 };

async function loadAwards() {
  try {
    const res = await fetch(API_BASE + "/entries", {
      headers: { Authorization: "Bearer " + _token },
    });
    if (!res.ok) throw new Error(await res.text());
    const entries = await res.json();

    const total = entries.reduce((sum, e) => sum + Number(e.points || 0), 0);
    totalPointsEl.textContent = total;

    const award = getAward(total);
    currentAwardEl.textContent = award;

    // Highlight award
    awardsList.querySelectorAll("li").forEach((li) => {
      if (li.dataset.award === award) {
        li.style.border = "2px solid #2563eb";
        li.style.background = "#eff6ff";
      } else {
        li.style.border = "1px solid #e5e7eb";
        li.style.background = "transparent";
      }
    });

    // Update nav badge
    const navBadge = document.getElementById("navBadge");
    if (navBadge) navBadge.innerHTML = formatBadge(award);
  } catch (err) {
    currentAwardEl.textContent = "Error loading";
  }
}

function getAward(points) {
  if (points >= THRESHOLDS.gold) return "Gold";
  if (points >= THRESHOLDS.silver) return "Silver";
  if (points >= THRESHOLDS.bronze) return "Bronze";
  return "None";
}

function formatBadge(b) {
  switch (b) {
    case "Bronze": return "🥉 Bronze";
    case "Silver": return "🥈 Silver";
    case "Gold": return "🥇 Gold";
    default: return "(None)";
  }
}

loadAwards();
const navBadge = document.getElementById("navBadge");
if (navBadge) navBadge.innerHTML = formatBadge(award);

function formatBadge(b) {
  switch (b) {
    case "Bronze": return "🥉 Bronze";
    case "Silver": return "🥈 Silver";
    case "Gold": return "🥇 Gold";
    default: return "(None)";
  }
}

window.logout = function () {
  localStorage.removeItem("token");
  localStorage.removeItem("username");
  localStorage.setItem("loggedOut", "true");
  window.location.href = "login.html";
};
