(() => {
  "use strict";

  const API_URL = "https://cmfteohycprcjrkknmoz.supabase.co/functions/v1/chorong-api";
  const PUBLISHABLE_KEY = "sb_publishable_NoMkmdMoxhHc3l1ItNYTtw_B9RCy0wX";
  const TOKEN_KEY = "chorong-diary-session-token";

  function getToken() {
    try {
      return localStorage.getItem(TOKEN_KEY) || "";
    } catch {
      return "";
    }
  }

  function setToken(token) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      else localStorage.removeItem(TOKEN_KEY);
    } catch {
      // Ignore storage quota / private mode failures
    }
  }

  async function callApi(action, payload = {}) {
    const headers = {
      "Content-Type": "application/json",
      apikey: PUBLISHABLE_KEY,
    };
    const token = getToken();
    if (token) headers["x-chorong-token"] = token;

    const response = await fetch(API_URL, {
      method: "POST",
      headers,
      body: JSON.stringify({ action, ...payload }),
    });

    let data = {};
    try {
      data = await response.json();
    } catch {
      data = {};
    }

    if (!response.ok) {
      const error = new Error(data.error || "서버 요청에 실패했습니다.");
      error.status = response.status;
      if (response.status === 401 && action !== "unlock") {
        setToken("");
        error.unauthorized = true;
      }
      throw error;
    }
    return data;
  }

  async function status() {
    return callApi("status");
  }

  async function setupPin(pin) {
    const data = await callApi("setup-pin", { pin });
    if (data.token) setToken(data.token);
    return data;
  }

  async function unlock(pin) {
    const data = await callApi("unlock", { pin });
    if (data.token) setToken(data.token);
    return data;
  }

  function lock() {
    setToken("");
  }

  async function listRange(firstDay, lastDay) {
    const data = await callApi("list", { from: firstDay, to: lastDay });
    return Array.isArray(data.photos) ? data.photos : [];
  }

  async function add(date, files) {
    const batch = Array.from(files);
    if (!batch.length) return;

    const meta = batch.map((file) => ({
      name: file.name || "사진",
      type: (file.type || "image/jpeg").toLowerCase(),
      size: file.size,
    }));

    const { uploads } = await callApi("prepare-upload", { date, files: meta });
    if (!Array.isArray(uploads) || uploads.length !== batch.length) {
      throw new Error("업로드 준비에 실패했습니다.");
    }

    const uploaded = [];
    for (let i = 0; i < batch.length; i++) {
      const file = batch[i];
      const target = uploads[i];
      const putRes = await fetch(target.signedUrl, {
        method: "PUT",
        headers: {
          "Content-Type": target.type || "image/jpeg",
          "x-upsert": "false",
        },
        body: file,
      });
      if (!putRes.ok) {
        throw new Error("클라우드에 사진을 올리지 못했습니다.");
      }
      uploaded.push({
        storagePath: target.storagePath,
        name: target.name,
        type: target.type,
        size: target.size,
      });
    }

    await callApi("confirm-upload", { date, items: uploaded });
  }

  async function remove(id) {
    await callApi("delete-photo", { id });
  }

  window.photoStore = Object.freeze({
    status,
    setupPin,
    unlock,
    lock,
    listRange,
    add,
    remove,
  });
})();
