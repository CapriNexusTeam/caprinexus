// tests/setupMockStorage.ts
// Mock seguro de localStorage para ambiente de teste Node.js

const storageMap = new Map<string, string>();

const localStorageMock = {
  getItem: (key: string) => storageMap.get(key) || null,
  setItem: (key: string, value: string) => storageMap.set(key, String(value)),
  removeItem: (key: string) => storageMap.delete(key),
  clear: () => storageMap.clear(),
  get length() { return storageMap.size; },
  key: (index: number) => Array.from(storageMap.keys())[index] || null
};

// @ts-ignore
globalThis.localStorage = localStorageMock;
