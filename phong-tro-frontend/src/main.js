import "./shared/styles/design-system.css";
import "./shared/styles/layout.css";
import "./shared/styles/dashboard.css";
import "./shared/styles/management.css";
import "./shared/styles/app.css";
import "./shared/styles/vietnamese.css";
import "./shared/styles/tabs.css";
import "./shared/styles/ui2-shell.css";
import { api } from "./core/api.js";
import { isAuthenticated, login, logout, validateSession } from "./core/session.js";
import { currentRoute, defaultRoute, go, renderRoute, routeAllowed } from "./core/router.js";
import { captureDraft, draftForUser, restoreDraft } from "./core/session-draft.mjs";
import { mountShell, setShellActive, unmountShell } from "./layout/app-shell.js";
import { closeModal, openProfileModal } from "./layout/modals.js";

const root = document.querySelector("#app");
let pendingDraft = null;
let resumeRoute = null;
let activeUser = null;

function loginScreen(message = "") {
  root.innerHTML = `<main class="login-shell"><section class="login-intro"><div class="brand">ISK19</div><div><p class="eyebrow">Quản lý chuỗi phòng trọ</p><h1>Mọi căn phòng, rõ ràng trong một nhịp.</h1><p>Quản lý tài sản, hợp đồng, vận hành và tài chính tại một nơi.</p></div></section><section class="login-form-panel"><h2>Chào mừng trở lại</h2><p>Đăng nhập để tiếp tục.</p><form id="login-form" class="login-form"><label>Tên đăng nhập<input name="ten_dang_nhap" autocomplete="username" required></label><label>Mật khẩu<input name="mat_khau" type="password" autocomplete="current-password" required></label><button class="btn btn--primary">Đăng nhập</button><p class="form-error" data-error></p></form></section></main>`;
  root.querySelector("[data-error]").textContent = message;
  root.querySelector("#login-form").addEventListener("submit", async (event) => {
    event.preventDefault(); const form = event.currentTarget; const error = root.querySelector("[data-error]"); const button = form.querySelector("button"); button.disabled = true;
    try {
      const currentUser = await login(Object.fromEntries(new FormData(form)));
      const returnRoute = draftForUser(pendingDraft, currentUser.ma_tai_khoan) && routeAllowed(pendingDraft.route, currentUser)
        ? pendingDraft.route : resumeRoute && routeAllowed(resumeRoute, currentUser) ? resumeRoute : defaultRoute(currentUser);
      pendingDraft = draftForUser(pendingDraft, currentUser.ma_tai_khoan);
      resumeRoute = null;
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}#${returnRoute}`);
      await boot();
    }
    catch (cause) { error.textContent = cause.message; } finally { button.disabled = false; }
  });
}

async function boot() {
  if (!isAuthenticated()) { logout(); loginScreen(); return; }
  let currentUser;
  try { currentUser = await validateSession(); }
  catch (error) {
    if (error.status === 401) return;
    root.innerHTML = `<main class="login-shell"><section class="login-form-panel"><h2>Không thể xác minh phiên đăng nhập</h2><p data-session-error></p><button class="btn btn--primary" data-retry-session>Thử lại</button></section></main>`;
    root.querySelector("[data-session-error]").textContent = error.message;
    root.querySelector("[data-retry-session]").addEventListener("click", boot);
    return;
  }
  if (!currentUser) { loginScreen(); return; }
  activeUser = currentUser;
  const main = mountShell(root, currentUser);
  const context = { api, user: currentUser, main, root, go, isTenant: currentUser.vai_tro === "KHACH_THUE", setActive: (tab) => setShellActive(root, tab, currentUser) };
  const refresh = async () => {
    await renderRoute(context);
    if (draftForUser(pendingDraft, currentUser.ma_tai_khoan) && currentRoute() === pendingDraft.route) {
      restoreDraft(root, pendingDraft);
      pendingDraft = null;
    }
  };
  window.onhashchange = refresh;
  if (!window.location.hash) {
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}#${defaultRoute(currentUser)}`);
  }
  await refresh();
  if (currentUser.vai_tro === "KHACH_THUE" && currentUser.mustChangePassword === true) {
    openProfileModal(currentUser, { required: true });
  }
}

window.addEventListener("isk19:password-changed", () => { boot(); });

window.addEventListener("isk19:session-expired", () => {
  const previousUser = activeUser;
  const previousRoute = currentRoute();
  if (previousUser) {
    pendingDraft = captureDraft(root, previousRoute, previousUser.ma_tai_khoan);
    resumeRoute = previousRoute;
  }
  activeUser = null;
  window.onhashchange = null;
  unmountShell();
  closeModal(true);
  document.querySelectorAll(".modal-overlay").forEach((overlay) => overlay.remove());
  loginScreen("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
});

boot();
