// tests/setupMockStorage.ts
// Mock seguro de localStorage e sessionStorage para ambiente de teste Node.js

const storageMap = new Map<string, string>();
const sessionStorageMap = new Map<string, string>();

const createStorageMock = (map: Map<string, string>) => ({
  getItem: (key: string) => map.get(key) || null,
  setItem: (key: string, value: string) => map.set(key, String(value)),
  removeItem: (key: string) => map.delete(key),
  clear: () => map.clear(),
  get length() { return map.size; },
  key: (index: number) => Array.from(map.keys())[index] || null
});

// @ts-ignore
globalThis.localStorage = createStorageMock(storageMap);
// @ts-ignore
globalThis.sessionStorage = createStorageMock(sessionStorageMap);

