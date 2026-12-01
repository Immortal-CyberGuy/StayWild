export function getToken() {
  try {
    return localStorage.getItem("token");
  } catch {
    return null;
  }
}
export function saveSession(data) {
  localStorage.setItem("user", JSON.stringify(data.user));
  localStorage.setItem("token", data.token);
  window.dispatchEvent(new Event("staywild-session"));
}
export function logout() {
  try {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
  } finally {
    window.dispatchEvent(new Event("staywild-session"));
  }
}
