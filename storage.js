(() => {
  "use strict";

  const storeName = "photos";

  function openDatabase() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open("chorong-photo-diary", 1);
      request.onupgradeneeded = () => {
        const store = request.result.createObjectStore(storeName, {
          keyPath: "id",
          autoIncrement: true
        });
        store.createIndex("date", "date");
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function add(date, files) {
    const batch = Array.from(files);
    if (!batch.length) return;
    const database = await openDatabase();
    try {
      await new Promise((resolve, reject) => {
        const transaction = database.transaction(storeName, "readwrite");
        transaction.oncomplete = () => resolve();
        transaction.onabort = () => reject(transaction.error || new Error("사진 저장을 중단했습니다."));
        const store = transaction.objectStore(storeName);
        try {
          for (const file of batch) {
            store.add({ date, blob: file, name: file.name || "사진" });
          }
        } catch (error) {
          transaction.abort();
          reject(error);
        }
      });
    } finally {
      database.close();
    }
  }

  async function listRange(firstDay, lastDay) {
    const database = await openDatabase();
    try {
      return await new Promise((resolve, reject) => {
        const transaction = database.transaction(storeName, "readonly");
        const index = transaction.objectStore(storeName).index("date");
        const range = IDBKeyRange.bound(firstDay, lastDay);
        const request = index.getAll(range);
        transaction.oncomplete = () => resolve(request.result);
        transaction.onabort = () => reject(transaction.error || new Error("사진을 불러오지 못했습니다."));
      });
    } finally {
      database.close();
    }
  }

  window.photoStore = Object.freeze({ add, listRange });
})();
