function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('show-diagonal', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('audio')
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}
async function run(mode, fn) {
  const db = await open()
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('audio', mode)
      const query = fn(tx.objectStore('audio'))
      tx.oncomplete = () => resolve(query?.result)
      tx.onerror = tx.onabort = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}
const get = (key) => run('readonly', (s) => s.get(key))
const captionKey = (f) => 'sub:' + f.name + ':' + f.size
export const saveCaptions = (file, text) => run('readwrite', (s) => s.put(text, captionKey(file)))
export const savedCaptions = (file) => get(captionKey(file))
export const clearCaptions = (file) => run('readwrite', (s) => s.delete(captionKey(file)))
