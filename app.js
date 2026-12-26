(() => {
  "use strict";

  const ACCOUNTS_KEY = "diemdanh_tabs9_accounts_v1";
  const LEGACY_STORAGE_KEY = "diemdanh_tabs9_v1";
  const USER_DATA_PREFIX = "diemdanh_tabs9_data_";
  const DEFAULT_SESSION = "Buổi Sáng";

  const STATUS_LABELS = {
    present: "Có mặt",
    excused: "Vắng có phép",
    unexcused: "Vắng không phép",
    late: "Đi trễ",
    unmarked: "Chưa điểm danh"
  };

  const STATUS_SHORT = {
    present: "CM",
    excused: "VCP",
    unexcused: "VKP",
    late: "ĐT",
    unmarked: "-"
  };

  const FILTER_LABELS = {
    all: "Tất cả học sinh",
    absent_all: "Học sinh vắng (có phép & không phép)",
    excused: "Học sinh vắng có phép",
    unexcused: "Học sinh vắng không phép",
    late: "Học sinh đi trễ",
    present: "Học sinh có mặt",
    unmarked: "Học sinh chưa điểm danh"
  };

  // Pure-JS SHA-256 so password hashing works identically on HTTPS, localhost, and LAN HTTP
  function sha256(str) {
    const utf8 = unescape(encodeURIComponent(str));
    const words = [];
    for (let i = 0; i < utf8.length; i++) {
      words[i >> 2] |= utf8.charCodeAt(i) << (24 - (i % 4) * 8);
    }
    const bitLen = utf8.length * 8;
    words[bitLen >> 5] |= 0x80 << (24 - (bitLen % 32));
    words[((bitLen + 64 >> 9) << 4) + 15] = bitLen;

    const k = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];
    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const rotr = (n, x) => (x >>> n) | (x << (32 - n));

    for (let i = 0; i < words.length; i += 16) {
      const w = new Array(64);
      for (let t = 0; t < 16; t++) w[t] = words[i + t] | 0;
      for (let t = 16; t < 64; t++) {
        const s0 = rotr(7, w[t - 15]) ^ rotr(18, w[t - 15]) ^ (w[t - 15] >>> 3);
        const s1 = rotr(17, w[t - 2]) ^ rotr(19, w[t - 2]) ^ (w[t - 2] >>> 10);
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let t = 0; t < 64; t++) {
        const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
        const ch = (e & f) ^ (~e & g);
        const temp1 = (h + S1 + ch + k[t] + w[t]) | 0;
        const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) | 0;
        h = g; g = f; f = e; e = (d + temp1) | 0;
        d = c; c = b; b = a; a = (temp1 + temp2) | 0;
      }
      h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0;
      h4 = (h4 + e) | 0; h5 = (h5 + f) | 0; h6 = (h6 + g) | 0; h7 = (h7 + h) | 0;
    }
    return [h0, h1, h2, h3, h4, h5, h6, h7]
      .map((n) => (n >>> 0).toString(16).padStart(8, "0"))
      .join("");
  }

  function todayISO() {
    const d = new Date();
    const tzOffset = d.getTimezoneOffset() * 60000;
    return new Date(d.getTime() - tzOffset).toISOString().slice(0, 10);
  }

  function formatDateVN(iso) {
    if (!iso) return "";
    const [y, m, d] = iso.split("-");
    return `${d}/${m}/${y}`;
  }

  function formatTimeVN(isoDateTime) {
    if (!isoDateTime) return "";
    const d = new Date(isoDateTime);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }) +
      " " + d.toLocaleDateString("vi-VN");
  }

  function uid(prefix = "id") {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function makeSessionKey(date, sessionName) {
    return `${date}__${sessionName || DEFAULT_SESSION}`;
  }

  function normalizeState(parsed) {
    if (!parsed || !Array.isArray(parsed.classes) || parsed.classes.length === 0) {
      return null;
    }
    if (!parsed.currentDate) parsed.currentDate = todayISO();
    if (!parsed.currentSessionName) parsed.currentSessionName = DEFAULT_SESSION;

    for (const cls of parsed.classes) {
      if (!Array.isArray(cls.students)) cls.students = [];
      if (!cls.records || typeof cls.records !== "object") cls.records = {};
      if (!cls.sessionNotes || typeof cls.sessionNotes !== "object") cls.sessionNotes = {};
      if (!Array.isArray(cls.savedSessions)) cls.savedSessions = [];

      for (const key of Object.keys(cls.records)) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(key)) {
          const newKey = makeSessionKey(key, DEFAULT_SESSION);
          if (!cls.records[newKey]) {
            cls.records[newKey] = cls.records[key];
          }
          delete cls.records[key];
        }
      }
    }
    return parsed;
  }

  function createEmptyState() {
    const defaultClassId = uid("cls");
    return {
      currentClassId: defaultClassId,
      currentDate: todayISO(),
      currentSessionName: DEFAULT_SESSION,
      classes: [
        {
          id: defaultClassId,
          name: "Lớp 10A1",
          students: [],
          records: {},
          sessionNotes: {},
          savedSessions: []
        }
      ]
    };
  }

  // --- Account Store ---
  function loadAccountStore() {
    try {
      const raw = localStorage.getItem(ACCOUNTS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.accounts)) {
          return parsed;
        }
      }
    } catch (e) {
      console.warn("Could not load accounts:", e);
    }
    return { currentUsername: null, accounts: [] };
  }

  let accountStore = loadAccountStore();

  function saveAccountStore() {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accountStore));
  }

  function getActiveAccount() {
    if (!accountStore.currentUsername) return null;
    return accountStore.accounts.find((a) => a.username === accountStore.currentUsername) || null;
  }

  function userStorageKey(username) {
    return `${USER_DATA_PREFIX}${username}`;
  }

  function hasLegacyData() {
    try {
      return Boolean(localStorage.getItem(LEGACY_STORAGE_KEY));
    } catch {
      return false;
    }
  }

  function loadUserState(username) {
    try {
      const raw = localStorage.getItem(userStorageKey(username));
      if (raw) {
        const normalized = normalizeState(JSON.parse(raw));
        if (normalized) return normalized;
      }
    } catch (e) {
      console.warn("Could not load user state:", e);
    }
    return createEmptyState();
  }

  let state = null;
  let authMode = "local"; // "google" | "local"
  let activeGoogleUser = null;
  let cloudReady = false;
  let cloudSyncTimer = null;

  let activeView = "attendance";
  let activeFilter = "all";
  let searchQuery = "";
  let historySearchQuery = "";
  let historyScope = "current";
  let pendingFileStudents = [];
  let activeImportTab = "paste";
  let activeDetailSession = null;
  let activeDetailFilter = "all";

  function cloudUserStorageKey(uidStr) {
    return `${USER_DATA_PREFIX}google_${uidStr}`;
  }

  function setSyncBadge(mode, text) {
    if (!elCloudSyncBadge) return;
    if (authMode !== "google") {
      elCloudSyncBadge.classList.add("hidden");
      return;
    }
    elCloudSyncBadge.classList.remove("hidden", "syncing", "error");
    if (mode === "syncing") elCloudSyncBadge.classList.add("syncing");
    else if (mode === "error") elCloudSyncBadge.classList.add("error");
    elCloudSyncBadge.textContent = text;
  }

  async function pushStateToCloud(snapshotState, user) {
    if (!window.CloudSync || !user) return;
    setSyncBadge("syncing", "⏳ Đang lưu lên Gmail...");
    try {
      await window.CloudSync.saveUserCloudState(user.uid, snapshotState, user);
      setSyncBadge("ok", "☁️ Đã lưu Cloud Gmail");
    } catch (err) {
      console.warn("Cloud save error:", err);
      setSyncBadge("error", "⚠️ Chưa đồng bộ Cloud");
    }
  }

  function saveState(immediateCloud = false) {
    if (!state) return;
    if (authMode === "google" && activeGoogleUser) {
      try {
        localStorage.setItem(cloudUserStorageKey(activeGoogleUser.uid), JSON.stringify(state));
      } catch {
        // ignore local quota
      }
      const userSnap = activeGoogleUser;
      const stateSnap = JSON.parse(JSON.stringify(state));
      clearTimeout(cloudSyncTimer);
      if (immediateCloud) {
        pushStateToCloud(stateSnap, userSnap);
      } else {
        setSyncBadge("syncing", "⏳ Đang đồng bộ...");
        cloudSyncTimer = setTimeout(() => pushStateToCloud(stateSnap, userSnap), 600);
      }
      return;
    }

    const acc = getActiveAccount();
    if (!acc) return;
    try {
      localStorage.setItem(userStorageKey(acc.username), JSON.stringify(state));
    } catch (e) {
      showToast("Không thể lưu dữ liệu vào bộ nhớ trình duyệt.");
    }
  }

  function getCurrentClass() {
    let cls = state.classes.find((c) => c.id === state.currentClassId);
    if (!cls) {
      cls = state.classes[0];
      state.currentClassId = cls.id;
    }
    if (!cls.records) cls.records = {};
    if (!cls.sessionNotes) cls.sessionNotes = {};
    if (!cls.savedSessions) cls.savedSessions = [];
    if (!cls.students) cls.students = [];
    return cls;
  }

  function currentSessionKey() {
    return makeSessionKey(state.currentDate, state.currentSessionName);
  }

  function getSessionRecord(cls, sessionKey) {
    if (!cls.records[sessionKey]) cls.records[sessionKey] = {};
    return cls.records[sessionKey];
  }

  function getStudentStatus(cls, sessionKey, studentId) {
    const day = getSessionRecord(cls, sessionKey);
    return day[studentId]?.status || "unmarked";
  }

  function getStudentNote(cls, sessionKey, studentId) {
    const day = getSessionRecord(cls, sessionKey);
    return day[studentId]?.note || "";
  }

  function setStudentStatus(studentId, status) {
    const cls = getCurrentClass();
    const sKey = currentSessionKey();
    const day = getSessionRecord(cls, sKey);
    const current = day[studentId]?.status || "unmarked";
    const nextStatus = current === status ? "unmarked" : status;
    day[studentId] = {
      status: nextStatus,
      note: day[studentId]?.note || ""
    };
    saveState();
    renderAll();
  }

  function setStudentNote(studentId, note) {
    const cls = getCurrentClass();
    const sKey = currentSessionKey();
    const day = getSessionRecord(cls, sKey);
    day[studentId] = {
      status: day[studentId]?.status || "unmarked",
      note
    };
    saveState();
    renderLiveSummary();
    renderSessionSaveStatus();
  }

  // DOM References
  const elAuthScreen = document.getElementById("authScreen");
  const elAppShell = document.getElementById("appShell");
  const elLoginForm = document.getElementById("loginForm");
  const elRegisterForm = document.getElementById("registerForm");
  const elAuthTabLogin = document.getElementById("authTabLogin");
  const elAuthTabRegister = document.getElementById("authTabRegister");
  const elLoginError = document.getElementById("loginError");
  const elRegisterError = document.getElementById("registerError");
  const elExistingAccountsBox = document.getElementById("existingAccountsBox");
  const elExistingAccountsChips = document.getElementById("existingAccountsChips");
  const elLegacyMigrateRow = document.getElementById("legacyMigrateRow");
  const elCurrentUserBadge = document.getElementById("currentUserBadge");
  const elCloudSyncBadge = document.getElementById("cloudSyncBadge");
  const elAccountSubtitle = document.getElementById("accountSubtitle");
  const elBtnChangePassword = document.getElementById("btnChangePassword");
  const elBtnGoogleLogin = document.getElementById("btnGoogleLogin");
  const elCloudConfigStatus = document.getElementById("cloudConfigStatus");
  const elGoogleAuthError = document.getElementById("googleAuthError");

  const elClassSelect = document.getElementById("classSelect");
  const elDateInput = document.getElementById("dateInput");
  const elSessionSelect = document.getElementById("sessionSelect");
  const elSessionNoteInput = document.getElementById("sessionNoteInput");
  const elSessionSaveStatus = document.getElementById("sessionSaveStatus");
  const elCurrentSessionLabel = document.getElementById("currentSessionLabel");
  const elStudentList = document.getElementById("studentListContainer");
  const elFilterBanner = document.getElementById("filterInfoBanner");
  const elSearchInput = document.getElementById("searchInput");
  const elLiveSummary = document.getElementById("liveSummaryBox");
  const elToast = document.getElementById("toast");

  const elViewAttendance = document.getElementById("viewAttendance");
  const elViewHistory = document.getElementById("viewHistory");
  const elTabBtnAttendance = document.getElementById("tabBtnAttendance");
  const elTabBtnHistory = document.getElementById("tabBtnHistory");
  const elBadgeSavedCount = document.getElementById("badgeSavedCount");
  const elHistoryList = document.getElementById("historyListContainer");
  const elHistorySearch = document.getElementById("historySearchInput");
  const elHistoryScope = document.getElementById("historyScopeSelect");

  let toastTimer = null;
  function showToast(msg) {
    elToast.textContent = msg;
    elToast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => elToast.classList.add("hidden"), 2600);
  }

  // --- Auth UI & Handlers ---
  function switchAuthTab(tab) {
    const isLogin = tab === "login";
    elAuthTabLogin.classList.toggle("active", isLogin);
    elAuthTabRegister.classList.toggle("active", !isLogin);
    elLoginForm.classList.toggle("hidden", !isLogin);
    elRegisterForm.classList.toggle("hidden", isLogin);
    elLoginError.classList.add("hidden");
    elRegisterError.classList.add("hidden");
  }

  function renderAuthScreen() {
    elAuthScreen.classList.remove("hidden");
    elAppShell.classList.add("hidden");

    if (accountStore.accounts.length > 0) {
      elExistingAccountsBox.classList.remove("hidden");
      elExistingAccountsChips.innerHTML = "";
      for (const acc of accountStore.accounts) {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "account-chip";
        chip.textContent = `${acc.displayName} (@${acc.username})`;
        chip.onclick = () => {
          document.getElementById("loginUsername").value = acc.username;
          document.getElementById("loginPassword").focus();
        };
        elExistingAccountsChips.appendChild(chip);
      }
      switchAuthTab("login");
    } else {
      elExistingAccountsBox.classList.add("hidden");
      switchAuthTab("register");
    }

    elLegacyMigrateRow.classList.toggle("hidden", !hasLegacyData());
  }

  function enterAppForAccount(acc) {
    authMode = "local";
    activeGoogleUser = null;
    accountStore.currentUsername = acc.username;
    saveAccountStore();
    state = loadUserState(acc.username);
    activeView = "attendance";
    activeFilter = "all";
    searchQuery = "";
    elSearchInput.value = "";

    elCurrentUserBadge.textContent = `👤 ${acc.displayName} (@${acc.username})`;
    elAccountSubtitle.textContent = `Tài khoản trên máy: ${acc.displayName} • Lưu riêng theo ngày & buổi`;
    elBtnChangePassword.classList.remove("hidden");
    setSyncBadge("hidden", "");

    elAuthScreen.classList.add("hidden");
    elAppShell.classList.remove("hidden");
    switchView("attendance");
    renderAll();
  }

  async function enterAppForGoogleUser(user) {
    authMode = "google";
    activeGoogleUser = user;
    accountStore.currentUsername = null;
    saveAccountStore();

    // Load cached copy first for instant UI
    let localCache = null;
    try {
      const raw = localStorage.getItem(cloudUserStorageKey(user.uid));
      if (raw) localCache = normalizeState(JSON.parse(raw));
    } catch {
      // ignore
    }
    state = localCache || createEmptyState();
    activeView = "attendance";
    activeFilter = "all";
    searchQuery = "";
    elSearchInput.value = "";

    const label = user.displayName || user.email || "Gmail";
    elCurrentUserBadge.textContent = `📧 ${user.email || label}`;
    elAccountSubtitle.textContent = `Tài khoản Gmail: ${user.email || label} • Tự động lưu & đồng bộ Cloud`;
    elBtnChangePassword.classList.add("hidden");
    setSyncBadge("syncing", "⏳ Đang tải dữ liệu Gmail...");

    elAuthScreen.classList.add("hidden");
    elAppShell.classList.remove("hidden");
    switchView("attendance");
    renderAll();

    // Sync latest state from Cloud Firestore
    try {
      const remoteRaw = await window.CloudSync.loadUserCloudState(user.uid);
      const remote = normalizeState(remoteRaw);
      if (remote) {
        state = remote;
        localStorage.setItem(cloudUserStorageKey(user.uid), JSON.stringify(state));
        setSyncBadge("ok", "☁️ Đã đồng bộ Gmail");
        renderAll();
      } else {
        // First time on Cloud for this Gmail: check if user had local legacy data to carry over
        if (!localCache && hasLegacyData()) {
          try {
            const legacy = normalizeState(JSON.parse(localStorage.getItem(LEGACY_STORAGE_KEY)));
            if (legacy && confirm("Tìm thấy dữ liệu điểm danh cũ trên máy. Chuyển lên tài khoản Gmail này luôn?")) {
              state = legacy;
              localStorage.removeItem(LEGACY_STORAGE_KEY);
            }
          } catch {
            // ignore
          }
        }
        await window.CloudSync.saveUserCloudState(user.uid, state, user);
        setSyncBadge("ok", "☁️ Đã lưu Cloud Gmail");
        renderAll();
      }
    } catch (err) {
      console.warn("Cloud load error:", err);
      setSyncBadge("error", "⚠️ Dùng bản offline tạm");
      showToast("Chưa tải được dữ liệu Cloud (kiểm tra Firestore Rules / mạng).");
    }
  }

  function updateCloudStatusUi() {
    const cfg = window.CloudSync?.getSavedConfig?.();
    if (cfg) {
      elCloudConfigStatus.textContent = `✓ Đã kết nối Firebase (${cfg.projectId})`;
      elCloudConfigStatus.classList.add("ready");
    } else {
      elCloudConfigStatus.textContent = "Chưa cấu hình Firebase — bấm Cài đặt Cloud để bật Gmail";
      elCloudConfigStatus.classList.remove("ready");
    }
  }

  elBtnGoogleLogin.addEventListener("click", async () => {
    elGoogleAuthError.classList.add("hidden");
    if (!window.CloudSync?.getSavedConfig()) {
      document.getElementById("cloudSetupError").classList.add("hidden");
      openModal("cloudSetupModal");
      showToast("Hãy dán cấu hình Firebase để kích hoạt đăng nhập Gmail.");
      return;
    }

    try {
      elBtnGoogleLogin.disabled = true;
      if (!cloudReady) {
        const res = await window.CloudSync.initCloud((u) => {
          if (u && authMode !== "google") {
            enterAppForGoogleUser(u);
          }
        });
        cloudReady = Boolean(res?.configured);
      }
      const user = await window.CloudSync.signInWithGoogle();
      if (user) {
        await enterAppForGoogleUser(user);
        showToast(`Đã đăng nhập ${user.email}`);
      }
    } catch (err) {
      elGoogleAuthError.textContent = `Không thể đăng nhập Gmail: ${err?.message || err}`;
      elGoogleAuthError.classList.remove("hidden");
    } finally {
      elBtnGoogleLogin.disabled = false;
    }
  });

  document.getElementById("btnOpenCloudSetup").addEventListener("click", () => {
    const existing = window.CloudSync?.getSavedConfig();
    document.getElementById("cloudConfigTextarea").value = existing ? JSON.stringify(existing, null, 2) : "";
    document.getElementById("cloudSetupError").classList.add("hidden");
    openModal("cloudSetupModal");
  });

  document.getElementById("btnSaveCloudConfig").addEventListener("click", async () => {
    const errEl = document.getElementById("cloudSetupError");
    errEl.classList.add("hidden");
    try {
      const cfg = window.CloudSync.parseConfigInput(document.getElementById("cloudConfigTextarea").value);
      window.CloudSync.saveConfig(cfg);
      cloudReady = false;
      const res = await window.CloudSync.initCloud((u) => {
        if (u) enterAppForGoogleUser(u);
      });
      cloudReady = Boolean(res?.configured);
      updateCloudStatusUi();
      closeModal("cloudSetupModal");
      showToast("Đã kết nối Firebase! Giờ bạn có thể bấm Đăng nhập bằng Gmail.");
    } catch (err) {
      errEl.textContent = err.message || "Cấu hình không hợp lệ.";
      errEl.classList.remove("hidden");
    }
  });

  document.getElementById("btnDownloadFirebaseConfig").addEventListener("click", () => {
    const errEl = document.getElementById("cloudSetupError");
    errEl.classList.add("hidden");
    try {
      const raw = document.getElementById("cloudConfigTextarea").value.trim();
      const cfg = raw ? window.CloudSync.parseConfigInput(raw) : window.CloudSync.getSavedConfig();
      if (!cfg) throw new Error("Hãy dán firebaseConfig vào ô trên trước khi tải file.");
      const content = window.CloudSync.buildConfigFileContent(cfg);
      const blob = new Blob([content], { type: "application/javascript;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "firebase-config.js";
      a.click();
      URL.revokeObjectURL(url);
      showToast("Đã tải firebase-config.js! Upload file này lên GitHub để mọi máy tự kết nối.");
    } catch (err) {
      errEl.textContent = err.message || "Không thể tạo file cấu hình.";
      errEl.classList.remove("hidden");
    }
  });

  document.getElementById("btnClearCloudConfig").addEventListener("click", () => {
    window.CloudSync.clearSavedConfig();
    cloudReady = false;
    document.getElementById("cloudConfigTextarea").value = "";
    updateCloudStatusUi();
    showToast("Đã xóa cấu hình Firebase lưu trên trình duyệt.");
  });

  elAuthTabLogin.addEventListener("click", () => switchAuthTab("login"));
  elAuthTabRegister.addEventListener("click", () => switchAuthTab("register"));

  document.querySelectorAll("[data-toggle-pw]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const input = document.getElementById(btn.dataset.togglePw);
      if (!input) return;
      input.type = input.type === "password" ? "text" : "password";
    });
  });

  elLoginForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const username = document.getElementById("loginUsername").value.trim().toLowerCase();
    const password = document.getElementById("loginPassword").value;

    const acc = accountStore.accounts.find((a) => a.username === username);
    if (!acc || sha256(`${acc.salt}:${password}`) !== acc.passwordHash) {
      elLoginError.textContent = "Tên đăng nhập hoặc mật khẩu không đúng.";
      elLoginError.classList.remove("hidden");
      return;
    }

    elLoginError.classList.add("hidden");
    document.getElementById("loginPassword").value = "";
    enterAppForAccount(acc);
    showToast(`Chào mừng ${acc.displayName}!`);
  });

  elRegisterForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const displayName = document.getElementById("regDisplayName").value.trim();
    const username = document.getElementById("regUsername").value.trim().toLowerCase();
    const password = document.getElementById("regPassword").value;
    const confirmPw = document.getElementById("regPasswordConfirm").value;

    if (!displayName) {
      elRegisterError.textContent = "Vui lòng nhập tên hiển thị.";
      elRegisterError.classList.remove("hidden");
      return;
    }
    if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
      elRegisterError.textContent = "Tên đăng nhập gồm 3–32 ký tự chữ thường không dấu, số, dấu chấm hoặc gạch dưới.";
      elRegisterError.classList.remove("hidden");
      return;
    }
    if (accountStore.accounts.some((a) => a.username === username)) {
      elRegisterError.textContent = `Tên đăng nhập "${username}" đã tồn tại trên máy này.`;
      elRegisterError.classList.remove("hidden");
      return;
    }
    if (password.length < 4) {
      elRegisterError.textContent = "Mật khẩu cần ít nhất 4 ký tự.";
      elRegisterError.classList.remove("hidden");
      return;
    }
    if (password !== confirmPw) {
      elRegisterError.textContent = "Mật khẩu nhập lại chưa khớp.";
      elRegisterError.classList.remove("hidden");
      return;
    }

    const salt = uid("slt");
    const newAcc = {
      username,
      displayName,
      salt,
      passwordHash: sha256(`${salt}:${password}`),
      createdAt: new Date().toISOString()
    };

    // Migrate legacy data if requested and present
    if (hasLegacyData() && document.getElementById("chkMigrateLegacy").checked) {
      try {
        const legacy = normalizeState(JSON.parse(localStorage.getItem(LEGACY_STORAGE_KEY)));
        if (legacy) {
          localStorage.setItem(userStorageKey(username), JSON.stringify(legacy));
          localStorage.removeItem(LEGACY_STORAGE_KEY);
        }
      } catch {
        // Ignore malformed legacy data
      }
    }

    accountStore.accounts.push(newAcc);
    saveAccountStore();

    elRegisterError.classList.add("hidden");
    elRegisterForm.reset();
    enterAppForAccount(newAcc);
    showToast(`Đã tạo tài khoản ${displayName}!`);
  });

  document.getElementById("btnLogout").addEventListener("click", async () => {
    clearTimeout(cloudSyncTimer);
    if (authMode === "google" && window.CloudSync) {
      try {
        await window.CloudSync.signOutGoogle();
      } catch {
        // ignore
      }
    }
    authMode = "local";
    activeGoogleUser = null;
    accountStore.currentUsername = null;
    saveAccountStore();
    state = null;
    renderAuthScreen();
    showToast("Đã đăng xuất tài khoản.");
  });

  document.getElementById("btnChangePassword").addEventListener("click", () => {
    document.getElementById("oldPwInput").value = "";
    document.getElementById("newPwInput").value = "";
    document.getElementById("newPwConfirmInput").value = "";
    openModal("passwordModal");
  });

  document.getElementById("btnConfirmChangePw").addEventListener("click", () => {
    const acc = getActiveAccount();
    if (!acc) return;
    const oldPw = document.getElementById("oldPwInput").value;
    const newPw = document.getElementById("newPwInput").value;
    const newPwConfirm = document.getElementById("newPwConfirmInput").value;

    if (sha256(`${acc.salt}:${oldPw}`) !== acc.passwordHash) {
      showToast("Mật khẩu hiện tại không đúng.");
      return;
    }
    if (newPw.length < 4) {
      showToast("Mật khẩu mới cần ít nhất 4 ký tự.");
      return;
    }
    if (newPw !== newPwConfirm) {
      showToast("Mật khẩu mới nhập lại chưa khớp.");
      return;
    }

    acc.salt = uid("slt");
    acc.passwordHash = sha256(`${acc.salt}:${newPw}`);
    saveAccountStore();
    closeModal("passwordModal");
    showToast("Đã đổi mật khẩu thành công!");
  });

  // --- Attendance Core ---
  function computeCounts(cls, sessionKey) {
    const counts = {
      total: cls.students.length,
      present: 0,
      excused: 0,
      unexcused: 0,
      late: 0,
      unmarked: 0,
      absent_all: 0
    };
    for (const s of cls.students) {
      const st = getStudentStatus(cls, sessionKey, s.id);
      counts[st] = (counts[st] || 0) + 1;
    }
    counts.absent_all = counts.excused + counts.unexcused;
    return counts;
  }

  function computeCountsFromEntries(entries) {
    const counts = {
      total: entries.length,
      present: 0,
      excused: 0,
      unexcused: 0,
      late: 0,
      unmarked: 0,
      absent_all: 0
    };
    for (const e of entries) {
      const st = e.status || "unmarked";
      counts[st] = (counts[st] || 0) + 1;
    }
    counts.absent_all = counts.excused + counts.unexcused;
    return counts;
  }

  function matchesFilter(status, filter) {
    if (filter === "all") return true;
    if (filter === "absent_all") return status === "excused" || status === "unexcused";
    return status === filter;
  }

  function buildSessionSnapshot(cls, date, sessionName) {
    const sKey = makeSessionKey(date, sessionName);
    const entries = cls.students.map((s) => ({
      studentId: s.id,
      name: s.name,
      code: s.code || "",
      status: getStudentStatus(cls, sKey, s.id),
      note: getStudentNote(cls, sKey, s.id).trim()
    }));
    return {
      classId: cls.id,
      className: cls.name,
      date,
      sessionName,
      sessionKey: sKey,
      sessionNote: (cls.sessionNotes[sKey] || "").trim(),
      counts: computeCountsFromEntries(entries),
      entries
    };
  }

  function hasUnsavedChanges(cls, savedObj) {
    if (!savedObj) return true;
    const snap = buildSessionSnapshot(cls, state.currentDate, state.currentSessionName);
    if (snap.sessionNote !== (savedObj.sessionNote || "")) return true;
    if (snap.entries.length !== (savedObj.entries || []).length) return true;
    for (let i = 0; i < snap.entries.length; i++) {
      const a = snap.entries[i];
      const b = savedObj.entries[i];
      if (!b || a.studentId !== b.studentId || a.status !== b.status || a.note !== b.note) {
        return true;
      }
    }
    return false;
  }

  function saveCurrentSessionToHistory() {
    const cls = getCurrentClass();
    if (cls.students.length === 0) {
      showToast("Lớp chưa có học sinh để lưu buổi điểm danh.");
      return;
    }

    const sKey = currentSessionKey();
    cls.sessionNotes[sKey] = elSessionNoteInput.value.trim();
    const snap = buildSessionSnapshot(cls, state.currentDate, state.currentSessionName);
    const nowIso = new Date().toISOString();

    const existingIdx = cls.savedSessions.findIndex((s) => s.sessionKey === sKey);
    if (existingIdx !== -1) {
      const prev = cls.savedSessions[existingIdx];
      cls.savedSessions[existingIdx] = {
        ...prev,
        ...snap,
        updatedAt: nowIso
      };
      showToast(`Đã cập nhật kết quả ${state.currentSessionName} ngày ${formatDateVN(state.currentDate)}!`);
    } else {
      cls.savedSessions.unshift({
        id: uid("ses"),
        ...snap,
        savedAt: nowIso,
        updatedAt: nowIso
      });
      showToast(`Đã lưu kết quả ${state.currentSessionName} ngày ${formatDateVN(state.currentDate)}!`);
    }

    saveState(true);
    renderAll();
  }

  function renderSessionSaveStatus() {
    const cls = getCurrentClass();
    const sKey = currentSessionKey();
    const saved = cls.savedSessions.find((s) => s.sessionKey === sKey);
    const totalSavedAll = state.classes.reduce((sum, c) => sum + (c.savedSessions?.length || 0), 0);
    elBadgeSavedCount.textContent = totalSavedAll;

    if (!saved) {
      elSessionSaveStatus.textContent = "Chưa lưu vào lịch sử";
      elSessionSaveStatus.classList.remove("saved");
      return;
    }

    if (hasUnsavedChanges(cls, saved)) {
      elSessionSaveStatus.textContent = "● Có thay đổi mới — nhấn Lưu để cập nhật";
      elSessionSaveStatus.classList.remove("saved");
    } else {
      elSessionSaveStatus.textContent = `✓ Đã lưu vào lịch sử (${formatTimeVN(saved.updatedAt || saved.savedAt)})`;
      elSessionSaveStatus.classList.add("saved");
    }
  }

  function renderClassOptions() {
    elClassSelect.innerHTML = "";
    for (const cls of state.classes) {
      const opt = document.createElement("option");
      opt.value = cls.id;
      opt.textContent = `${cls.name} (${cls.students.length} HS)`;
      if (cls.id === state.currentClassId) opt.selected = true;
      elClassSelect.appendChild(opt);
    }
    elDateInput.value = state.currentDate;
    elSessionSelect.value = state.currentSessionName;
    const cls = getCurrentClass();
    const sKey = currentSessionKey();
    elSessionNoteInput.value = cls.sessionNotes[sKey] || "";
    elCurrentSessionLabel.textContent = `${cls.name} • ${state.currentSessionName} • ${formatDateVN(state.currentDate)}`;
  }

  function renderStatsAndBadges(counts) {
    document.getElementById("statTotal").textContent = counts.total;
    document.getElementById("statPresent").textContent = counts.present;
    document.getElementById("statExcused").textContent = counts.excused;
    document.getElementById("statUnexcused").textContent = counts.unexcused;
    document.getElementById("statLate").textContent = counts.late;
    document.getElementById("statUnmarked").textContent = counts.unmarked;

    document.getElementById("badgeAll").textContent = counts.total;
    document.getElementById("badgeAbsentAll").textContent = counts.absent_all;
    document.getElementById("badgeExcused").textContent = counts.excused;
    document.getElementById("badgeUnexcused").textContent = counts.unexcused;
    document.getElementById("badgeLate").textContent = counts.late;
    document.getElementById("badgePresent").textContent = counts.present;
    document.getElementById("badgeUnmarked").textContent = counts.unmarked;

    document.querySelectorAll(".filter-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.filter === activeFilter);
    });
  }

  function buildReportTextFromEntries({ className, date, sessionName, sessionNote, entries }) {
    const counts = computeCountsFromEntries(entries);
    const excused = [];
    const unexcused = [];
    const late = [];

    entries.forEach((e, idx) => {
      const note = (e.note || "").trim();
      const label = `${idx + 1}. ${e.name}${e.code ? ` (${e.code})` : ""}${note ? ` - ${note}` : ""}`;
      if (e.status === "excused") excused.push(label);
      else if (e.status === "unexcused") unexcused.push(label);
      else if (e.status === "late") late.push(label);
    });

    const lines = [
      `ĐIỂM DANH ${className.toUpperCase()} - ${sessionName.toUpperCase()} - NGÀY ${formatDateVN(date)}`
    ];
    if (sessionNote) {
      lines.push(`Ghi chú buổi học: ${sessionNote}`);
    }
    lines.push(
      `Sĩ số: ${counts.total} | Có mặt: ${counts.present} | Vắng: ${counts.absent_all} (CP: ${counts.excused}, KP: ${counts.unexcused}) | Đi trễ: ${counts.late}`
    );

    if (excused.length > 0) {
      lines.push("", `Vắng có phép (${excused.length}):`, ...excused);
    }
    if (unexcused.length > 0) {
      lines.push("", `Vắng không phép (${unexcused.length}):`, ...unexcused);
    }
    if (late.length > 0) {
      lines.push("", `Đi trễ (${late.length}):`, ...late);
    }
    if (excused.length === 0 && unexcused.length === 0 && late.length === 0) {
      lines.push("", "Chưa ghi nhận học sinh vắng hoặc đi trễ.");
    }
    return lines.join("\n");
  }

  function renderLiveSummary() {
    const cls = getCurrentClass();
    const snap = buildSessionSnapshot(cls, state.currentDate, state.currentSessionName);
    elLiveSummary.textContent = buildReportTextFromEntries(snap);
  }

  function renderStudentList() {
    const cls = getCurrentClass();
    const sKey = currentSessionKey();
    const q = searchQuery.trim().toLowerCase();

    const filtered = cls.students
      .map((student, index) => ({
        student,
        index,
        status: getStudentStatus(cls, sKey, student.id),
        note: getStudentNote(cls, sKey, student.id)
      }))
      .filter((item) => {
        if (!matchesFilter(item.status, activeFilter)) return false;
        if (!q) return true;
        return (
          item.student.name.toLowerCase().includes(q) ||
          (item.student.code || "").toLowerCase().includes(q)
        );
      });

    if (activeFilter !== "all") {
      elFilterBanner.classList.remove("hidden");
      elFilterBanner.innerHTML = `
        <span>Đang lọc: <strong>${FILTER_LABELS[activeFilter]}</strong> (${filtered.length} học sinh)</span>
        <button class="btn btn-ghost btn-sm" id="btnClearFilterBanner">Hiện tất cả</button>
      `;
      document.getElementById("btnClearFilterBanner").onclick = () => {
        activeFilter = "all";
        renderAll();
      };
    } else {
      elFilterBanner.classList.add("hidden");
      elFilterBanner.innerHTML = "";
    }

    elStudentList.innerHTML = "";

    if (cls.students.length === 0) {
      elStudentList.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">📝</div>
          <h3>Chưa có danh sách học sinh trong ${escapeHtml(cls.name)}</h3>
          <p>Nhấn nút <strong>"Nhập danh sách"</strong> ở góc trên để dán danh sách hoặc mở file CSV / Excel (.xlsx).</p>
          <button class="btn btn-primary" id="btnEmptyImport">📥 Nhập danh sách ngay</button>
        </div>
      `;
      document.getElementById("btnEmptyImport").onclick = openImportModal;
      return;
    }

    if (filtered.length === 0) {
      elStudentList.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">🔍</div>
          <h3>Không có học sinh nào khớp bộ lọc</h3>
          <p>Thử chọn nút lọc khác hoặc xóa từ khóa tìm kiếm.</p>
        </div>
      `;
      return;
    }

    const frag = document.createDocumentFragment();
    for (const item of filtered) {
      const { student, index, status, note } = item;
      const row = document.createElement("div");
      row.className = `student-row status-${status}`;

      row.innerHTML = `
        <div class="student-info">
          <div class="student-index">${index + 1}</div>
          <div class="student-meta">
            <div class="student-name">${escapeHtml(student.name)}</div>
            ${student.code ? `<div class="student-code">Mã: ${escapeHtml(student.code)}</div>` : ""}
          </div>
        </div>
        <div class="student-actions-area">
          <div class="status-pills">
            <button class="status-pill ${status === "present" ? "active" : ""}" data-status="present">✓ Có mặt</button>
            <button class="status-pill ${status === "excused" ? "active" : ""}" data-status="excused">Vắng có phép</button>
            <button class="status-pill ${status === "unexcused" ? "active" : ""}" data-status="unexcused">Vắng K.phép</button>
            <button class="status-pill ${status === "late" ? "active" : ""}" data-status="late">⏰ Đi trễ</button>
          </div>
          <div class="note-row">
            <input type="text" class="note-input" placeholder="Ghi chú lý do (nếu có)..." value="${escapeAttr(note)}" />
            <button class="btn-delete-student" title="Xóa học sinh khỏi lớp" aria-label="Xóa học sinh">🗑️</button>
          </div>
        </div>
      `;

      row.querySelectorAll(".status-pill").forEach((pill) => {
        pill.addEventListener("click", () => {
          setStudentStatus(student.id, pill.dataset.status);
        });
      });

      const noteInput = row.querySelector(".note-input");
      noteInput.addEventListener("change", (e) => {
        setStudentNote(student.id, e.target.value);
      });

      row.querySelector(".btn-delete-student").addEventListener("click", () => {
        if (!confirm(`Xóa học sinh "${student.name}" khỏi ${cls.name}?`)) return;
        cls.students = cls.students.filter((s) => s.id !== student.id);
        saveState();
        renderAll();
        showToast(`Đã xóa ${student.name}`);
      });

      frag.appendChild(row);
    }

    elStudentList.appendChild(frag);
  }

  // --- History View ---
  function getAllVisibleSavedSessions() {
    const curCls = getCurrentClass();
    const list = [];
    const targetClasses = historyScope === "all" ? state.classes : [curCls];
    for (const c of targetClasses) {
      for (const s of c.savedSessions || []) {
        list.push({ ...s, ownerClassId: c.id, className: c.name });
      }
    }
    list.sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return (b.updatedAt || b.savedAt || "").localeCompare(a.updatedAt || a.savedAt || "");
    });

    const q = historySearchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter((s) => {
      const hay = [
        s.className,
        s.date,
        formatDateVN(s.date),
        s.sessionName,
        s.sessionNote || ""
      ].join(" ").toLowerCase();
      return hay.includes(q);
    });
  }

  function renderHistoryList() {
    const sessions = getAllVisibleSavedSessions();
    elHistoryList.innerHTML = "";

    if (sessions.length === 0) {
      elHistoryList.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <div class="empty-icon">📚</div>
          <h3>Chưa có buổi điểm danh nào được lưu</h3>
          <p>Tại màn hình <strong>Điểm danh buổi hiện tại</strong>, sau khi tích trạng thái học sinh, hãy nhấn nút <strong>"💾 Lưu kết quả buổi điểm danh"</strong> để lưu vào lịch sử.</p>
          <button class="btn btn-primary" id="btnGoToAttendance">📋 Quay lại điểm danh</button>
        </div>
      `;
      document.getElementById("btnGoToAttendance").onclick = () => switchView("attendance");
      return;
    }

    const frag = document.createDocumentFragment();
    for (const ses of sessions) {
      const counts = ses.counts || computeCountsFromEntries(ses.entries || []);
      const absentOrLate = (ses.entries || []).filter(
        (e) => e.status === "excused" || e.status === "unexcused" || e.status === "late"
      );
      const previewText = absentOrLate.length > 0
        ? absentOrLate
            .slice(0, 6)
            .map((e) => `• ${e.name}: ${STATUS_LABELS[e.status]}${e.note ? ` (${e.note})` : ""}`)
            .join("\n") + (absentOrLate.length > 6 ? `\n...và ${absentOrLate.length - 6} học sinh khác` : "")
        : "Không có học sinh vắng hay đi trễ.";

      const card = document.createElement("article");
      card.className = "history-card";
      card.innerHTML = `
        <div class="history-card-top">
          <div>
            <div class="history-card-title">${escapeHtml(ses.className)} • ${escapeHtml(ses.sessionName)}</div>
            <div class="history-card-sub">Ngày ${formatDateVN(ses.date)} • Lưu lúc ${formatTimeVN(ses.updatedAt || ses.savedAt)}</div>
          </div>
          <button class="btn-delete-student" data-action="delete" title="Xóa buổi đã lưu" aria-label="Xóa">🗑️</button>
        </div>
        ${ses.sessionNote ? `<div class="history-note">${escapeHtml(ses.sessionNote)}</div>` : ""}
        <div class="history-pills">
          <span class="mini-pill mini-total">Sĩ số: ${counts.total}</span>
          <span class="mini-pill mini-present">Có mặt: ${counts.present}</span>
          <span class="mini-pill mini-excused">Vắng CP: ${counts.excused}</span>
          <span class="mini-pill mini-unexcused">Vắng KP: ${counts.unexcused}</span>
          <span class="mini-pill mini-late">Đi trễ: ${counts.late}</span>
        </div>
        <div class="history-preview-names">${escapeHtml(previewText)}</div>
        <div class="history-card-actions">
          <button class="btn btn-primary btn-sm" data-action="detail">👁️ Xem chi tiết</button>
          <button class="btn btn-secondary btn-sm" data-action="copy">📋 Sao chép</button>
          <button class="btn btn-ghost btn-sm" data-action="csv">📤 CSV</button>
        </div>
      `;

      card.querySelector('[data-action="detail"]').onclick = () => openSessionDetailModal(ses);
      card.querySelector('[data-action="copy"]').onclick = async () => {
        const text = buildReportTextFromEntries(ses);
        try {
          await navigator.clipboard.writeText(text);
          showToast("Đã sao chép báo cáo buổi học!");
        } catch {
          prompt("Sao chép nội dung bên dưới:", text);
        }
      };
      card.querySelector('[data-action="csv"]').onclick = () => exportSessionCsv(ses);
      card.querySelector('[data-action="delete"]').onclick = () => {
        if (!confirm(`Xóa kết quả ${ses.sessionName} ngày ${formatDateVN(ses.date)} (${ses.className})?`)) return;
        const owner = state.classes.find((c) => c.id === ses.ownerClassId);
        if (owner) {
          owner.savedSessions = owner.savedSessions.filter((x) => x.id !== ses.id);
          saveState();
          renderAll();
          showToast("Đã xóa buổi điểm danh khỏi lịch sử.");
        }
      };

      frag.appendChild(card);
    }
    elHistoryList.appendChild(frag);
  }

  function openSessionDetailModal(ses) {
    activeDetailSession = ses;
    activeDetailFilter = "all";
    document.getElementById("sessionDetailTitle").textContent =
      `${ses.className} • ${ses.sessionName} (${formatDateVN(ses.date)})`;
    renderSessionDetailBody();
    openModal("sessionDetailModal");
  }

  function renderSessionDetailBody() {
    if (!activeDetailSession) return;
    const ses = activeDetailSession;
    const counts = computeCountsFromEntries(ses.entries || []);

    document.getElementById("sessionDetailMeta").innerHTML = `
      <span class="mini-pill mini-total">Sĩ số: ${counts.total}</span>
      <span class="mini-pill mini-present">Có mặt: ${counts.present}</span>
      <span class="mini-pill mini-excused">Vắng CP: ${counts.excused}</span>
      <span class="mini-pill mini-unexcused">Vắng KP: ${counts.unexcused}</span>
      <span class="mini-pill mini-late">Đi trễ: ${counts.late}</span>
      ${ses.sessionNote ? `<span class="pill-date">📝 ${escapeHtml(ses.sessionNote)}</span>` : ""}
    `;

    const filterDefs = [
      { key: "all", label: `Tất cả (${counts.total})` },
      { key: "absent_all", label: `Vắng (${counts.absent_all})` },
      { key: "excused", label: `Vắng CP (${counts.excused})` },
      { key: "unexcused", label: `Vắng KP (${counts.unexcused})` },
      { key: "late", label: `Đi trễ (${counts.late})` },
      { key: "present", label: `Có mặt (${counts.present})` }
    ];

    const filterRow = document.getElementById("sessionDetailFilterRow");
    filterRow.innerHTML = "";
    for (const f of filterDefs) {
      const btn = document.createElement("button");
      btn.className = `btn btn-sm ${activeDetailFilter === f.key ? "btn-primary" : "btn-ghost"}`;
      btn.textContent = f.label;
      btn.onclick = () => {
        activeDetailFilter = f.key;
        renderSessionDetailBody();
      };
      filterRow.appendChild(btn);
    }

    const listEl = document.getElementById("sessionDetailList");
    const items = (ses.entries || [])
      .map((e, idx) => ({ ...e, stt: idx + 1 }))
      .filter((e) => matchesFilter(e.status || "unmarked", activeDetailFilter));

    if (items.length === 0) {
      listEl.innerHTML = `<div class="empty-state">Không có học sinh nào ở mục lọc này.</div>`;
      return;
    }

    listEl.innerHTML = items
      .map(
        (e) => `
        <div class="detail-student-item">
          <div>
            <strong>${e.stt}. ${escapeHtml(e.name)}</strong>
            ${e.code ? `<span class="student-code"> (${escapeHtml(e.code)})</span>` : ""}
            ${e.note ? `<div class="student-code">Ghi chú: ${escapeHtml(e.note)}</div>` : ""}
          </div>
          <span class="status-tag tag-${e.status || "unmarked"}">${STATUS_LABELS[e.status || "unmarked"]}</span>
        </div>
      `
      )
      .join("");
  }

  function exportSessionCsv(ses) {
    const entries = ses.entries || [];
    if (entries.length === 0) {
      showToast("Buổi này chưa có danh sách học sinh.");
      return;
    }
    const header = ["STT", "Mã HS", "Họ và tên", "Ngày", "Buổi", "Trạng thái", "Ghi chú"];
    const rows = [header];
    entries.forEach((e, idx) => {
      rows.push([
        idx + 1,
        e.code || "",
        e.name,
        formatDateVN(ses.date),
        ses.sessionName,
        STATUS_LABELS[e.status || "unmarked"],
        e.note || ""
      ]);
    });
    downloadCsv(
      rows,
      `diemdanh_${ses.className.replace(/\s+/g, "_")}_${ses.date}_${ses.sessionName.replace(/\s+/g, "_")}.csv`
    );
    showToast("Đã tải xuống file CSV!");
  }

  function downloadCsv(rows, filename) {
    const csv = "\uFEFF" + rows
      .map((r) => r.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(","))
      .join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function switchView(view) {
    activeView = view;
    elViewAttendance.classList.toggle("hidden", view !== "attendance");
    elViewHistory.classList.toggle("hidden", view !== "history");
    elTabBtnAttendance.classList.toggle("active", view === "attendance");
    elTabBtnHistory.classList.toggle("active", view === "history");
    if (view === "history") {
      renderHistoryList();
    }
  }

  function renderAll() {
    if (!state) return;
    const cls = getCurrentClass();
    const sKey = currentSessionKey();
    const counts = computeCounts(cls, sKey);
    renderClassOptions();
    renderStatsAndBadges(counts);
    renderStudentList();
    renderLiveSummary();
    renderSessionSaveStatus();
    if (activeView === "history") {
      renderHistoryList();
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  function escapeAttr(str) {
    return escapeHtml(str).replaceAll("'", "&#39;");
  }

  // --- Parsing pasted text, CSV/TSV, and XLSX ---
  function isHeaderLine(cols) {
    const joined = cols.join(" ").toLowerCase();
    return (
      /\b(họ\s*(và\s*)?tên|ho\s*ten|tên học sinh|full\s*name|name)\b/i.test(joined) ||
      (/^(stt|no\.?|#)$/i.test((cols[0] || "").trim()) && cols.length >= 2 && /tên|name/i.test(cols[1] || ""))
    );
  }

  function parseRowsToStudents(rows) {
    if (!rows || rows.length === 0) return [];
    let startIdx = 0;
    let nameCol = -1;
    let codeCol = -1;

    const firstRow = rows[0].map((c) => String(c || "").trim());
    if (isHeaderLine(firstRow)) {
      startIdx = 1;
      firstRow.forEach((cell, idx) => {
        const lower = cell.toLowerCase();
        if (nameCol === -1 && /(họ\s*(và\s*)?tên|ho\s*ten|tên\s*hs|học\s*sinh|name)/i.test(lower)) {
          nameCol = idx;
        } else if (codeCol === -1 && /(mã|code|sbd|id)/i.test(lower)) {
          codeCol = idx;
        }
      });
    }

    const students = [];
    for (let i = startIdx; i < rows.length; i++) {
      const rawCols = rows[i].map((c) => String(c || "").trim()).filter((c, idx, arr) => c !== "" || idx < arr.length);
      if (rawCols.every((c) => c === "")) continue;

      let name = "";
      let code = "";

      if (nameCol !== -1) {
        name = (rows[i][nameCol] || "").toString().trim();
        if (codeCol !== -1) code = (rows[i][codeCol] || "").toString().trim();
      } else {
        const nonEmpty = rawCols.filter(Boolean);
        if (nonEmpty.length === 1) {
          name = nonEmpty[0].replace(/^\s*\d+\s*[\.\)\-:]\s+/, "").trim();
        } else if (nonEmpty.length === 2) {
          if (/^\d+$/.test(nonEmpty[0])) {
            name = nonEmpty[1];
          } else {
            code = nonEmpty[0];
            name = nonEmpty[1];
          }
        } else if (nonEmpty.length >= 3) {
          if (/^\d+$/.test(nonEmpty[0])) {
            if (nonEmpty[1].length <= 12 && !nonEmpty[1].includes(" ")) {
              code = nonEmpty[1];
              name = nonEmpty[2];
            } else {
              name = nonEmpty[1];
            }
          } else {
            code = nonEmpty[0];
            name = nonEmpty[1];
          }
        }
      }

      if (name) {
        students.push({ id: uid("hs"), name, code });
      }
    }
    return students;
  }

  function parseCsvText(text) {
    const clean = text.replace(/^\uFEFF/, "");
    const lines = clean.split(/\r?\n/).filter((l) => l.trim() !== "");
    if (lines.length === 0) return [];

    const sample = lines[0];
    let delim = ",";
    if (sample.includes("\t")) delim = "\t";
    else if (sample.includes(";") && !sample.includes(",")) delim = ";";

    const rows = lines.map((line) => {
      const cells = [];
      let cur = "";
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQuotes && line[i + 1] === '"') {
            cur += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (ch === delim && !inQuotes) {
          cells.push(cur.trim());
          cur = "";
        } else {
          cur += ch;
        }
      }
      cells.push(cur.trim());
      return cells;
    });

    return parseRowsToStudents(rows);
  }

  async function readZipEntries(arrayBuffer) {
    const bytes = new Uint8Array(arrayBuffer);
    const view = new DataView(arrayBuffer);
    const entries = {};

    let eocdOffset = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
      if (view.getUint32(i, true) === 0x06054b50) {
        eocdOffset = i;
        break;
      }
    }
    if (eocdOffset === -1) throw new Error("Không phải file .xlsx hợp lệ.");

    const cdOffset = view.getUint32(eocdOffset + 16, true);
    const cdCount = view.getUint16(eocdOffset + 10, true);
    const decoder = new TextDecoder("utf-8");

    let offset = cdOffset;
    for (let idx = 0; idx < cdCount; idx++) {
      if (view.getUint32(offset, true) !== 0x02014b50) break;
      const compressionMethod = view.getUint16(offset + 10, true);
      const compressedSize = view.getUint32(offset + 20, true);
      const nameLen = view.getUint16(offset + 28, true);
      const extraLen = view.getUint16(offset + 30, true);
      const commentLen = view.getUint16(offset + 32, true);
      const localHeaderOffset = view.getUint32(offset + 42, true);

      const fileName = decoder.decode(bytes.slice(offset + 46, offset + 46 + nameLen));
      offset += 46 + nameLen + extraLen + commentLen;

      if (
        fileName === "xl/sharedStrings.xml" ||
        /^xl\/worksheets\/sheet\d+\.xml$/i.test(fileName)
      ) {
        const lhNameLen = view.getUint16(localHeaderOffset + 26, true);
        const lhExtraLen = view.getUint16(localHeaderOffset + 28, true);
        const dataStart = localHeaderOffset + 30 + lhNameLen + lhExtraLen;
        const compressedData = bytes.slice(dataStart, dataStart + compressedSize);

        let rawBytes;
        if (compressionMethod === 0) {
          rawBytes = compressedData;
        } else if (compressionMethod === 8) {
          if (typeof DecompressionStream === "undefined") {
            throw new Error("Trình duyệt chưa hỗ trợ giải nén .xlsx, hãy lưu sang .csv.");
          }
          const ds = new DecompressionStream("deflate-raw");
          const stream = new Blob([compressedData]).stream().pipeThrough(ds);
          const buf = await new Response(stream).arrayBuffer();
          rawBytes = new Uint8Array(buf);
        } else {
          continue;
        }
        entries[fileName] = decoder.decode(rawBytes);
      }
    }
    return entries;
  }

  function colRefToIndex(ref) {
    const match = /^([A-Z]+)/i.exec(ref || "");
    if (!match) return 0;
    const letters = match[1].toUpperCase();
    let col = 0;
    for (let i = 0; i < letters.length; i++) {
      col = col * 26 + (letters.charCodeAt(i) - 64);
    }
    return col - 1;
  }

  async function parseXlsxFile(file) {
    const buf = await file.arrayBuffer();
    const entries = await readZipEntries(buf);
    const parser = new DOMParser();

    const sharedStrings = [];
    if (entries["xl/sharedStrings.xml"]) {
      const ssDoc = parser.parseFromString(entries["xl/sharedStrings.xml"], "application/xml");
      const siNodes = ssDoc.getElementsByTagName("si");
      for (const si of siNodes) {
        const tNodes = si.getElementsByTagName("t");
        let text = "";
        for (const t of tNodes) text += t.textContent || "";
        sharedStrings.push(text);
      }
    }

    const sheetKey = Object.keys(entries)
      .filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k))
      .sort()[0];
    if (!sheetKey) throw new Error("Không tìm thấy trang tính trong file .xlsx.");

    const sheetDoc = parser.parseFromString(entries[sheetKey], "application/xml");
    const rowNodes = sheetDoc.getElementsByTagName("row");
    const rows = [];

    for (const rNode of rowNodes) {
      const rowArr = [];
      const cells = rNode.getElementsByTagName("c");
      for (const cNode of cells) {
        const ref = cNode.getAttribute("r") || "";
        const colIdx = ref ? colRefToIndex(ref) : rowArr.length;
        const type = cNode.getAttribute("t");
        let val = "";
        if (type === "s") {
          const v = cNode.getElementsByTagName("v")[0];
          const idx = parseInt(v?.textContent || "0", 10);
          val = sharedStrings[idx] ?? "";
        } else if (type === "inlineStr") {
          const t = cNode.getElementsByTagName("t")[0];
          val = t?.textContent || "";
        } else {
          const v = cNode.getElementsByTagName("v")[0];
          val = v?.textContent || "";
        }
        rowArr[colIdx] = val;
      }
      rows.push(rowArr);
    }
    return parseRowsToStudents(rows);
  }

  // --- Modals & Events ---
  function openModal(id) {
    document.getElementById(id).classList.remove("hidden");
  }

  function closeModal(id) {
    document.getElementById(id).classList.add("hidden");
  }

  function openImportModal() {
    pendingFileStudents = [];
    document.getElementById("fileInput").value = "";
    document.getElementById("filePreviewInfo").classList.add("hidden");
    openModal("importModal");
  }

  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => closeModal(btn.dataset.closeModal));
  });

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeImportTab = btn.dataset.tab;
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
      document.getElementById("tabPaste").classList.toggle("active", activeImportTab === "paste");
      document.getElementById("tabFile").classList.toggle("active", activeImportTab === "file");
    });
  });

  document.getElementById("btnImport").addEventListener("click", openImportModal);

  document.getElementById("btnLoadSample").addEventListener("click", () => {
    document.getElementById("pasteTextarea").value = [
      "HS01, Nguyễn Văn An",
      "HS02, Trần Thị Bình",
      "HS03, Lê Hoàng Cường",
      "HS04, Phạm Minh Dũng",
      "HS05, Võ Ngọc Hân",
      "HS06, Đặng Quốc Khánh",
      "HS07, Bùi Thanh Lan",
      "HS08, Hoàng Gia Minh",
      "HS09, Đỗ Thu Thảo",
      "HS10, Ngô Tuấn Vũ"
    ].join("\n");
  });

  document.getElementById("fileInput").addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    const preview = document.getElementById("filePreviewInfo");
    if (!file) return;

    try {
      let parsed = [];
      if (file.name.toLowerCase().endsWith(".xlsx")) {
        parsed = await parseXlsxFile(file);
      } else {
        const text = await file.text();
        parsed = parseCsvText(text);
      }
      pendingFileStudents = parsed;
      preview.classList.remove("hidden");
      preview.innerHTML = `Đã đọc file <strong>${escapeHtml(file.name)}</strong>: tìm thấy <strong>${parsed.length}</strong> học sinh.` +
        (parsed.length > 0 ? `<br/>Ví dụ: ${parsed.slice(0, 3).map((s) => escapeHtml(s.name)).join(", ")}...` : "");
    } catch (err) {
      pendingFileStudents = [];
      preview.classList.remove("hidden");
      preview.textContent = `Lỗi đọc file: ${err.message || err}`;
    }
  });

  document.getElementById("btnConfirmImport").addEventListener("click", () => {
    const mode = document.querySelector('input[name="importMode"]:checked')?.value || "append";
    let imported = [];
    if (activeImportTab === "paste") {
      const text = document.getElementById("pasteTextarea").value;
      imported = parseCsvText(text);
    } else {
      imported = pendingFileStudents;
    }

    if (imported.length === 0) {
      showToast("Chưa có học sinh hợp lệ để nhập.");
      return;
    }

    const cls = getCurrentClass();
    if (mode === "replace") {
      cls.students = imported;
    } else {
      cls.students = [...cls.students, ...imported];
    }
    saveState();
    closeModal("importModal");
    document.getElementById("pasteTextarea").value = "";
    renderAll();
    showToast(`Đã nhập ${imported.length} học sinh vào ${cls.name}`);
  });

  // Single student modal
  document.getElementById("btnAddOneStudent").addEventListener("click", () => {
    document.getElementById("studentCodeInput").value = "";
    document.getElementById("studentNameInput").value = "";
    openModal("studentModal");
    document.getElementById("studentNameInput").focus();
  });

  document.getElementById("btnSaveSingleStudent").addEventListener("click", () => {
    const name = document.getElementById("studentNameInput").value.trim();
    const code = document.getElementById("studentCodeInput").value.trim();
    if (!name) {
      showToast("Vui lòng nhập họ tên học sinh.");
      return;
    }
    const cls = getCurrentClass();
    cls.students.push({ id: uid("hs"), name, code });
    saveState();
    closeModal("studentModal");
    renderAll();
    showToast(`Đã thêm ${name}`);
  });

  // View Switcher
  elTabBtnAttendance.addEventListener("click", () => switchView("attendance"));
  elTabBtnHistory.addEventListener("click", () => switchView("history"));

  // Class, Date, Session controls
  elClassSelect.addEventListener("change", (e) => {
    state.currentClassId = e.target.value;
    saveState(true);
    renderAll();
  });

  elDateInput.addEventListener("change", (e) => {
    if (!e.target.value) return;
    state.currentDate = e.target.value;
    saveState(true);
    renderAll();
  });

  elSessionSelect.addEventListener("change", (e) => {
    state.currentSessionName = e.target.value;
    saveState(true);
    renderAll();
  });

  elSessionNoteInput.addEventListener("input", (e) => {
    const cls = getCurrentClass();
    cls.sessionNotes[currentSessionKey()] = e.target.value;
    saveState();
    renderLiveSummary();
    renderSessionSaveStatus();
  });

  document.getElementById("btnSaveSession").addEventListener("click", saveCurrentSessionToHistory);

  document.getElementById("btnAddClass").addEventListener("click", () => {
    const name = prompt("Nhập tên lớp mới (ví dụ: Lớp 10A2):");
    if (!name || !name.trim()) return;
    const newCls = {
      id: uid("cls"),
      name: name.trim(),
      students: [],
      records: {},
      sessionNotes: {},
      savedSessions: []
    };
    state.classes.push(newCls);
    state.currentClassId = newCls.id;
    saveState();
    renderAll();
    showToast(`Đã tạo ${newCls.name}`);
  });

  document.getElementById("btnRenameClass").addEventListener("click", () => {
    const cls = getCurrentClass();
    const name = prompt("Đổi tên lớp:", cls.name);
    if (!name || !name.trim()) return;
    cls.name = name.trim();
    saveState(true);
    renderAll();
  });

  // Filter buttons
  document.querySelectorAll(".filter-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeFilter = btn.dataset.filter;
      renderAll();
    });
  });

  elSearchInput.addEventListener("input", (e) => {
    searchQuery = e.target.value;
    renderStudentList();
  });

  // History filters & actions
  elHistorySearch.addEventListener("input", (e) => {
    historySearchQuery = e.target.value;
    renderHistoryList();
  });

  elHistoryScope.addEventListener("change", (e) => {
    historyScope = e.target.value;
    renderHistoryList();
  });

  document.getElementById("btnExportAllSummaryCsv").addEventListener("click", () => {
    const cls = getCurrentClass();
    const sessions = [...(cls.savedSessions || [])].sort((a, b) => a.date.localeCompare(b.date));
    if (sessions.length === 0) {
      showToast("Lớp này chưa có buổi điểm danh nào được lưu.");
      return;
    }

    const studentMap = new Map();
    for (const s of cls.students) {
      studentMap.set(s.id, { id: s.id, name: s.name, code: s.code || "" });
    }
    for (const ses of sessions) {
      for (const e of ses.entries || []) {
        if (!studentMap.has(e.studentId)) {
          studentMap.set(e.studentId, { id: e.studentId, name: e.name, code: e.code || "" });
        }
      }
    }

    const header = [
      "STT",
      "Mã HS",
      "Họ và tên",
      "Tổng buổi",
      "Có mặt",
      "Vắng CP",
      "Vắng KP",
      "Đi trễ",
      ...sessions.map((s) => `${formatDateVN(s.date)} (${s.sessionName})`)
    ];
    const rows = [header];

    let idx = 0;
    for (const stu of studentMap.values()) {
      idx++;
      let cm = 0;
      let vcp = 0;
      let vkp = 0;
      let dt = 0;
      const perSession = sessions.map((ses) => {
        const entry = (ses.entries || []).find((x) => x.studentId === stu.id);
        const st = entry?.status || "unmarked";
        if (st === "present") cm++;
        else if (st === "excused") vcp++;
        else if (st === "unexcused") vkp++;
        else if (st === "late") dt++;
        return STATUS_SHORT[st] + (entry?.note ? ` (${entry.note})` : "");
      });
      rows.push([idx, stu.code, stu.name, sessions.length, cm, vcp, vkp, dt, ...perSession]);
    }

    downloadCsv(rows, `tonghop_diemdanh_${cls.name.replace(/\s+/g, "_")}.csv`);
    showToast(`Đã xuất bảng tổng hợp ${sessions.length} buổi!`);
  });

  document.getElementById("btnBackupJson").addEventListener("click", () => {
    const acc = getActiveAccount();
    const prefix = authMode === "google" && activeGoogleUser
      ? (activeGoogleUser.email || "gmail").split("@")[0]
      : (acc ? acc.username : "backup");
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `saoluu_${prefix}_${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Đã tải xuống file sao lưu dữ liệu tài khoản!");
  });

  document.getElementById("restoreJsonInput").addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const normalized = normalizeState(JSON.parse(text));
      if (!normalized) throw new Error("Cấu trúc file sao lưu không hợp lệ.");
      if (!confirm("Khôi phục dữ liệu từ file này sẽ thay thế dữ liệu của tài khoản hiện tại. Tiếp tục?")) {
        return;
      }
      state = normalized;
      saveState();
      renderAll();
      showToast("Đã khôi phục dữ liệu tài khoản thành công!");
    } catch (err) {
      showToast(`Lỗi khôi phục: ${err.message || err}`);
    }
  });

  // Session Detail Modal actions
  document.getElementById("btnDetailCopy").addEventListener("click", async () => {
    if (!activeDetailSession) return;
    const text = buildReportTextFromEntries(activeDetailSession);
    try {
      await navigator.clipboard.writeText(text);
      showToast("Đã sao chép báo cáo!");
    } catch {
      prompt("Sao chép nội dung bên dưới:", text);
    }
  });

  document.getElementById("btnDetailExportCsv").addEventListener("click", () => {
    if (activeDetailSession) exportSessionCsv(activeDetailSession);
  });

  document.getElementById("btnDetailLoadToEdit").addEventListener("click", () => {
    if (!activeDetailSession) return;
    const ses = activeDetailSession;
    const owner = state.classes.find((c) => c.id === ses.ownerClassId);
    if (!owner) return;

    state.currentClassId = owner.id;
    state.currentDate = ses.date;
    state.currentSessionName = ses.sessionName;

    const sKey = makeSessionKey(ses.date, ses.sessionName);
    owner.sessionNotes[sKey] = ses.sessionNote || "";
    const dayMap = {};
    for (const e of ses.entries || []) {
      dayMap[e.studentId] = { status: e.status || "unmarked", note: e.note || "" };
    }
    owner.records[sKey] = dayMap;
    saveState();
    closeModal("sessionDetailModal");
    switchView("attendance");
    renderAll();
    showToast(`Đã mở lại ${ses.sessionName} ngày ${formatDateVN(ses.date)} để chỉnh sửa.`);
  });

  // Quick mark & reset
  document.getElementById("btnMarkAllPresent").addEventListener("click", () => {
    const cls = getCurrentClass();
    if (cls.students.length === 0) return;
    const sKey = currentSessionKey();
    const day = getSessionRecord(cls, sKey);
    for (const s of cls.students) {
      day[s.id] = { status: "present", note: day[s.id]?.note || "" };
    }
    saveState();
    renderAll();
    showToast("Đã đánh dấu tất cả Có mặt.");
  });

  document.getElementById("btnResetDay").addEventListener("click", () => {
    const cls = getCurrentClass();
    if (!confirm(`Đặt lại toàn bộ trạng thái ${state.currentSessionName} ngày ${formatDateVN(state.currentDate)}?`)) return;
    cls.records[currentSessionKey()] = {};
    saveState();
    renderAll();
    showToast("Đã xóa trạng thái điểm danh buổi này.");
  });

  document.getElementById("btnClearRoster").addEventListener("click", () => {
    const cls = getCurrentClass();
    if (cls.students.length === 0) return;
    if (!confirm(`Xóa toàn bộ ${cls.students.length} học sinh của ${cls.name}?`)) return;
    cls.students = [];
    saveState();
    renderAll();
    showToast(`Đã xóa danh sách ${cls.name}`);
  });

  // Copy & Export CSV for current session
  document.getElementById("btnCopyReport").addEventListener("click", async () => {
    const cls = getCurrentClass();
    const snap = buildSessionSnapshot(cls, state.currentDate, state.currentSessionName);
    const text = buildReportTextFromEntries(snap);
    try {
      await navigator.clipboard.writeText(text);
      showToast("Đã sao chép báo cáo Vắng & Đi trễ!");
    } catch {
      prompt("Sao chép nội dung bên dưới:", text);
    }
  });

  document.getElementById("btnExportCsv").addEventListener("click", () => {
    const cls = getCurrentClass();
    const snap = buildSessionSnapshot(cls, state.currentDate, state.currentSessionName);
    exportSessionCsv(snap);
  });

  // Register Service Worker for offline PWA install on Tab S9
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }

  // Bootstrap: initialize Cloud (Gmail) if configured, otherwise local accounts
  (async function bootstrap() {
    updateCloudStatusUi();
    if (window.CloudSync?.getSavedConfig()) {
      try {
        const res = await window.CloudSync.initCloud((u) => {
          if (u) {
            enterAppForGoogleUser(u);
          } else if (authMode === "google") {
            activeGoogleUser = null;
            state = null;
            renderAuthScreen();
          } else {
            const activeAcc = getActiveAccount();
            if (activeAcc) enterAppForAccount(activeAcc);
            else renderAuthScreen();
          }
        });
        cloudReady = Boolean(res?.configured);
        if (res?.user) return;
      } catch (err) {
        console.warn("Cloud init failed:", err);
      }
    }

    const activeAcc = getActiveAccount();
    if (activeAcc) {
      enterAppForAccount(activeAcc);
    } else {
      renderAuthScreen();
    }
  })();
})();
