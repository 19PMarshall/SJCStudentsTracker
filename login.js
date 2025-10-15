const API_BASE = "http://127.0.0.1:3000";

console.log("✅ login.js loaded, API_BASE =", API_BASE);

function showNotification(message, isError = false) {
  const notification = document.getElementById("loginNotification");
  if (!notification) {
    console.log(message);
    return;
  }
  notification.textContent = message;
  notification.style.color = isError ? "red" : "green";
  notification.style.display = "block";
}

const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");
const showRegister = document.getElementById("showRegister");
const showLogin = document.getElementById("showLogin");

showRegister?.addEventListener("click", () => {
  loginForm.style.display = "none";
  registerForm.style.display = "block";
  showNotification("", false);
});

showLogin?.addEventListener("click", () => {
  registerForm.style.display = "none";
  loginForm.style.display = "block";
  showNotification("", false);
});

loginForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(loginForm));
  try {
    console.log("Attempting login with:", data.username);
    const res = await fetch(`${API_BASE}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const result = await res.json();
    console.log("Login response:", result);
    if (res.ok && result.token) {
      localStorage.setItem("token", result.token);
      localStorage.setItem("username", result.username || data.username);
      showNotification("Login successful.", false);
      window.location.href = "index.html";
    } else {
      showNotification(result.error || "Login failed", true);
    }
  } catch (err) {
    console.error("Login fetch error:", err.message);
    let msg = "Network error. Please try again.";
    if (!navigator.onLine) msg = "You appear offline.";
    else msg += " (Ensure backend server is running at http://127.0.0.1:3000)";
    showNotification(msg, true);
  }
});

registerForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(registerForm));
  try {
    console.log("Attempting register with:", data.username);
    const res = await fetch(`${API_BASE}/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const result = await res.json();
    console.log("Register response:", result);
    if (res.ok && result.token) {
      localStorage.setItem("token", result.token);
      localStorage.setItem("username", result.username || data.username);
      showNotification("Registration successful. Redirecting...", false);
      window.location.href = "index.html";
    } else {
      showNotification(result.error || "Registration failed", true);
    }
  } catch (err) {
    console.error("Register fetch error:", err.message);
    let msg = "Network error. Please try again.";
    if (!navigator.onLine) msg = "You appear offline.";
    else msg += " (Ensure backend server is running at http://127.0.0.1:3000)";
    showNotification(msg, true);
  }
});