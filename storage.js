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

  const metadataUrl = location.protocol === "file:"
    ? "https://chorong-diary.vercel.app/api/photo-metadata"
    : "/api/photo-metadata";

  async function metadata(action, payload = {}) {
    const response = await fetch(metadataUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-chorong-token": getToken() },
      body: JSON.stringify({ action, ...payload }),
      cache: "no-store",
    });
    if (response.ok) return response.json();
    const data = await response.json().catch(() => ({}));
    const error = new Error(data.error || "메모와 즐겨찾기에 연결하지 못했습니다.");
    if (response.status === 401) {
      setToken("");
      error.unauthorized = true;
    }
    throw error;
  }

  async function listRange(firstDay, lastDay) {
    const query = { from: firstDay, to: lastDay };
    try {
      const data = await metadata("list", query);
      return data.photos;
    } catch (error) {
      if (error.unauthorized) throw error;
      const data = await callApi("list", query);
      return data.photos.map(photo => ({ ...photo, metadataUnavailable: true }));
    }
  }

  async function listFavorites() {
    const data = await metadata("favorites");
    return data.photos;
  }

  async function updatePhoto(id, patch, date) {
    const [[field, value]] = Object.entries(patch);
    await metadata("update", { date, id, field, value });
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

  async function remove(id, date) {
    await callApi("delete-photo", { id });
    // The photo server has already confirmed deletion. Orphaned labels are
    // filtered out by the metadata API if cleanup is temporarily unavailable.
    await metadata("clear-deleted", { date, id }).catch(() => {});
  }

  window.photoStore = Object.freeze({
    status,
    setupPin,
    unlock,
    lock,
    listRange,
    listFavorites,
    updatePhoto,
    add,
    remove,
  });
})();
