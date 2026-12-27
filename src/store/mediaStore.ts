import { AssetItem } from '../types/project';

export interface StoredMediaRecord {
  id: string;
  blob: Blob;
  assetMeta: AssetItem;
  createdAt: number;
}

/**
 * 媒体持久化适配器接口。
 * 默认采用浏览器本地 IndexedDB；若在受限环境（如部分浏览器的 file:// 隐私模式）下
 * IndexedDB 不可用，自动降级为会话内存存储，保证单文件 HTML 永不报错。
 */
export interface MediaStorageAdapter {
  saveMedia(id: string, blob: Blob, assetMeta: AssetItem): Promise<void>;
  getMedia(id: string): Promise<StoredMediaRecord | null>;
  listMedia(): Promise<StoredMediaRecord[]>;
  deleteMedia(id: string): Promise<void>;
  clearAll(): Promise<void>;
}

const DB_NAME = 'cat_meme_studio_db';
const DB_VERSION = 1;
const STORE_NAME = 'media_blobs';

class IndexedDBMediaStore implements MediaStorageAdapter {
  private dbPromise: Promise<IDBDatabase> | null = null;
  private memoryFallback = new Map<string, StoredMediaRecord>();

  private openDB(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;
    this.dbPromise = new Promise((resolve, reject) => {
      try {
        if (typeof indexedDB === 'undefined') {
          reject(new Error('IndexedDB 不可用'));
          return;
        }
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error ?? new Error('无法打开 IndexedDB'));
      } catch (err) {
        reject(err instanceof Error ? err : new Error('IndexedDB 访问受限'));
      }
    });
    return this.dbPromise;
  }

  public async saveMedia(id: string, blob: Blob, assetMeta: AssetItem): Promise<void> {
    const cleanMeta: AssetItem = {
      ...assetMeta,
      url: undefined,
    };
    const record: StoredMediaRecord = {
      id,
      blob,
      assetMeta: cleanMeta,
      createdAt: Date.now(),
    };
    this.memoryFallback.set(id, record);
    try {
      const db = await this.openDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('保存素材失败'));
      });
    } catch {
      // 降级为当前会话内存保存
    }
  }

  public async getMedia(id: string): Promise<StoredMediaRecord | null> {
    try {
      const db = await this.openDB();
      const found = await new Promise<StoredMediaRecord | null>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(id);
        req.onsuccess = () => resolve((req.result as StoredMediaRecord | undefined) ?? null);
        req.onerror = () => reject(req.error ?? new Error('读取素材失败'));
      });
      return found ?? this.memoryFallback.get(id) ?? null;
    } catch {
      return this.memoryFallback.get(id) ?? null;
    }
  }

  public async listMedia(): Promise<StoredMediaRecord[]> {
    try {
      const db = await this.openDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => resolve((req.result as StoredMediaRecord[]) ?? []);
        req.onerror = () => reject(req.error ?? new Error('列出素材失败'));
      });
    } catch {
      return Array.from(this.memoryFallback.values());
    }
  }

  public async deleteMedia(id: string): Promise<void> {
    this.memoryFallback.delete(id);
    try {
      const db = await this.openDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('删除素材失败'));
      });
    } catch {
      // ignore
    }
  }

  public async clearAll(): Promise<void> {
    this.memoryFallback.clear();
    try {
      const db = await this.openDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('清空素材失败'));
      });
    } catch {
      // ignore
    }
  }
}

export const mediaStore: MediaStorageAdapter = new IndexedDBMediaStore();
