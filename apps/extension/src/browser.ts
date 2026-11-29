/**
 * The small part of the extension API we use. Chrome and Firefox (MV3) both
 * provide it as `chrome`, with promise-returning methods. Read lazily, so
 * modules importing this still load in tests.
 */
interface StorageArea {
  get(keys: string | string[]): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
}

export interface ExtensionApi {
  storage: { sync: StorageArea };
  runtime: { openOptionsPage(): Promise<void> };
}

export const extension = (): ExtensionApi =>
  (globalThis as unknown as { chrome: ExtensionApi }).chrome;
