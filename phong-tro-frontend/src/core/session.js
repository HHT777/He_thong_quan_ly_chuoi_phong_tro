import { api, TOKEN_KEY, clearStoredSession } from "./api.js";

const USER_KEY = "trohub_user";
export const user = () => { try { return JSON.parse(localStorage.getItem(USER_KEY) || "null"); } catch { return null; } };
export const isAuthenticated = () => Boolean(localStorage.getItem(TOKEN_KEY) && user());

export async function login(credentials) {
  const result = await api.post("/auth/login", credentials);
  localStorage.setItem(TOKEN_KEY, result.data.token);
  localStorage.setItem(USER_KEY, JSON.stringify(result.data.user));
  return result.data.user;
}

export async function validateSession() {
  if (!isAuthenticated()) return null;
  const result = await api.get("/auth/profile");
  const profile = result.data;
  if (!profile || !["CHU_TRO", "KHACH_THUE"].includes(profile.vai_tro)) {
    clearStoredSession();
    return null;
  }
  const currentUser = { ...profile, ma_khach_thue: profile.khachThue?.ma_khach_thue ?? null };
  localStorage.setItem(USER_KEY, JSON.stringify(currentUser));
  return currentUser;
}

export function logout() {
  clearStoredSession();
}
