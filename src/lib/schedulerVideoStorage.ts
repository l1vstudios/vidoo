async function accessVideo<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const database = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('vidoo-scheduler-media', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('videos');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction('videos', mode);
      const request = operation(transaction.objectStore('videos'));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error ?? new Error('Penyimpanan video dibatalkan.'));
    });
  } finally {
    database.close();
  }
}

export function saveSchedulerVideo(id: string, file: File): Promise<IDBValidKey> {
  return accessVideo('readwrite', store => store.put(file, id));
}

export function loadSchedulerVideo(id: string): Promise<Blob | undefined> {
  return accessVideo<Blob | undefined>('readonly', store => store.get(id));
}

export function deleteSchedulerVideo(id: string): Promise<undefined> {
  return accessVideo('readwrite', store => store.delete(id));
}
