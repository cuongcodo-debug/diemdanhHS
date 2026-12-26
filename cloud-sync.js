(() => {
  "use strict";

  const CLOUD_CONFIG_KEY = "diemdanh_tabs9_firebase_cfg_v1";
  const SDK_VERSION = "11.0.2";

  let appInstance = null;
  let authInstance = null;
  let dbInstance = null;
  let sdkModules = null;
  let currentFirebaseUser = null;

  function parseConfigInput(rawText) {
    const trimmed = String(rawText || "").trim();
    if (!trimmed) throw new Error("Nội dung cấu hình đang trống.");

    // Allow pasting full JS snippet like `const firebaseConfig = { ... };`
    const braceStart = trimmed.indexOf("{");
    const braceEnd = trimmed.lastIndexOf("}");
    if (braceStart === -1 || braceEnd === -1 || braceEnd <= braceStart) {
      throw new Error("Không tìm thấy khối {...} của firebaseConfig.");
    }
    const objStr = trimmed.slice(braceStart, braceEnd + 1);

    // Convert unquoted JS object keys (`apiKey: "..."`) to valid JSON (`"apiKey": "..."`)
    const jsonLike = objStr
      .replace(/\/\/.*$/gm, "")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/([{,]\s*)([a-zA-Z0-9_]+)\s*:/g, '$1"$2":')
      .replace(/'([^']*)'/g, '"$1"')
      .replace(/,\s*([}\]])/g, "$1");

    const parsed = JSON.parse(jsonLike);
    if (!parsed.apiKey || !parsed.authDomain || !parsed.projectId) {
      throw new Error("Thiếu trường bắt buộc (apiKey, authDomain, projectId).");
    }
    return parsed;
  }

  function getSavedConfig() {
    if (window.FIREBASE_CONFIG && window.FIREBASE_CONFIG.apiKey && window.FIREBASE_CONFIG.projectId) {
      return window.FIREBASE_CONFIG;
    }
    try {
      const raw = localStorage.getItem(CLOUD_CONFIG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.apiKey && parsed.projectId) return parsed;
      }
    } catch {
      // ignore
    }
    return null;
  }

  function saveConfig(cfg) {
    localStorage.setItem(CLOUD_CONFIG_KEY, JSON.stringify(cfg));
  }

  function clearSavedConfig() {
    localStorage.removeItem(CLOUD_CONFIG_KEY);
  }

  async function loadSdk() {
    if (sdkModules) return sdkModules;
    const base = `https://www.gstatic.com/firebasejs/${SDK_VERSION}`;
    const [appMod, authMod, fsMod] = await Promise.all([
      import(`${base}/firebase-app.js`),
      import(`${base}/firebase-auth.js`),
      import(`${base}/firebase-firestore.js`)
    ]);
    sdkModules = { appMod, authMod, fsMod };
    return sdkModules;
  }

  async function initCloud(onUserChanged) {
    const cfg = getSavedConfig();
    if (!cfg) {
      return { configured: false };
    }

    const { appMod, authMod, fsMod } = await loadSdk();
    if (!appInstance) {
      appInstance = appMod.initializeApp(cfg);
      authInstance = authMod.getAuth(appInstance);
      try {
        dbInstance = fsMod.initializeFirestore(appInstance, {
          localCache: fsMod.persistentLocalCache({
            tabManager: fsMod.persistentMultipleTabManager()
          })
        });
      } catch {
        dbInstance = fsMod.getFirestore(appInstance);
      }
    }

    // Check redirect login result (important for mobile/tablet PWA standalone mode)
    try {
      await authMod.getRedirectResult(authInstance);
    } catch (e) {
      console.warn("Redirect sign-in note:", e);
    }

    authMod.onAuthStateChanged(authInstance, (user) => {
      currentFirebaseUser = user || null;
      if (onUserChanged) onUserChanged(currentFirebaseUser);
    });

    return { configured: true, user: authInstance.currentUser };
  }

  async function signInWithGoogle() {
    if (!authInstance || !sdkModules) {
      throw new Error("Chưa cấu hình Firebase Cloud.");
    }
    const { authMod } = sdkModules;
    const provider = new authMod.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });

    try {
      const cred = await authMod.signInWithPopup(authInstance, provider);
      return cred.user;
    } catch (err) {
      if (
        err?.code === "auth/popup-blocked" ||
        err?.code === "auth/operation-not-supported-in-this-environment"
      ) {
        await authMod.signInWithRedirect(authInstance, provider);
        return null;
      }
      throw err;
    }
  }

  async function signOutGoogle() {
    if (!authInstance || !sdkModules) return;
    await sdkModules.authMod.signOut(authInstance);
    currentFirebaseUser = null;
  }

  async function loadUserCloudState(uid) {
    if (!dbInstance || !sdkModules) return null;
    const { fsMod } = sdkModules;
    const ref = fsMod.doc(dbInstance, "users", uid, "attendance", "state");
    const snap = await fsMod.getDoc(ref);
    if (!snap.exists()) return null;
    const data = snap.data();
    return data?.payload ? JSON.parse(data.payload) : null;
  }

  async function saveUserCloudState(uid, stateObj, userMeta) {
    if (!dbInstance || !sdkModules) return;
    const { fsMod } = sdkModules;
    const ref = fsMod.doc(dbInstance, "users", uid, "attendance", "state");
    await fsMod.setDoc(ref, {
      email: userMeta?.email || "",
      displayName: userMeta?.displayName || "",
      updatedAt: new Date().toISOString(),
      payload: JSON.stringify(stateObj)
    });
  }

  function buildConfigFileContent(cfg) {
    return (
      "// File cấu hình Firebase cho ứng dụng Điểm Danh Tab S9\n" +
      "// Đặt file này vào thư mục gốc cùng index.html trên GitHub để mọi thiết bị tự kết nối Gmail.\n" +
      `window.FIREBASE_CONFIG = ${JSON.stringify(cfg, null, 2)};\n`
    );
  }

  window.CloudSync = {
    parseConfigInput,
    getSavedConfig,
    saveConfig,
    clearSavedConfig,
    initCloud,
    signInWithGoogle,
    signOutGoogle,
    loadUserCloudState,
    saveUserCloudState,
    buildConfigFileContent,
    getCurrentUser: () => currentFirebaseUser
  };
})();
