export class HttpRequestError extends Error {
  constructor(public status: number) { super(`请求失败: ${status}`); }
}

// 带超时与状态检查的 JSON 请求
export const fetchJSON = async <T = any>(url: string, timeout = 8000): Promise<T> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new HttpRequestError(res.status);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
};

export interface Song {
  name: string;
  artist: string;
  album?: string;
  url: string;
  cover: string;
  lrc: string;
}

function mediaUrl(value: unknown, base: URL) {
  if (typeof value !== "string" || !value.trim() || value.trimStart().startsWith("@")) return "";
  try {
    const url = new URL(value, base);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
  } catch {
    return "";
  }
}

/**
 * 音乐播放器
 */

// 与博客一致：仅缓存主接口歌单 15 分钟，兼顾打开速度与歌单更新时效；并发请求自动去重
const PLAYLIST_CACHE_TTL_MS = 15 * 60 * 1000;
const pendingPlaylists = new Map<string, Promise<Song[]>>();

function readPlaylistCache(key: string): Song[] | null {
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? "null") as { exp?: number; data?: Song[] } | null;
    if (raw && typeof raw.exp === "number" && raw.exp > Date.now() && Array.isArray(raw.data) && raw.data.length) {
      return raw.data;
    }
    if (raw) localStorage.removeItem(key);
  } catch {
    // ignore storage errors
  }
  return null;
}

function writePlaylistCache(key: string, list: Song[]) {
  try {
    localStorage.setItem(key, JSON.stringify({ exp: Date.now() + PLAYLIST_CACHE_TTL_MS, data: list }));
  } catch {
    // ignore quota/private-mode errors
  }
}

// 获取音乐播放列表
export const getPlayerList = (
  api: string,
  server: string,
  type: string,
  id: string,
  fallbackApi = "",
  useCache = true,
): Promise<Song[]> => {
  const key = `music-list:v1:${api}:${server}:${type}:${id}`;
  if (useCache) {
    const cached = readPlaylistCache(key);
    if (cached) return Promise.resolve(cached);
  }
  const existing = pendingPlaylists.get(key);
  if (existing) return existing;

  const request = (async () => {
    try {
      const list = await loadPlayerList(api, server, type, id);
      if (useCache) writePlaylistCache(key, list);
      return list;
    } catch (error) {
      if (!fallbackApi || (error instanceof HttpRequestError && error.status < 500)) throw error;
      // 备用接口结果不写入本地缓存，下次访问继续优先尝试主接口
      return loadPlayerList(fallbackApi, server, type, id);
    }
  })().finally(() => {
    pendingPlaylists.delete(key);
  });

  pendingPlaylists.set(key, request);
  return request;
};

let aplayerModulePromise: Promise<typeof import("@nova1751/aplayer")> | undefined;
export const loadAPlayerModule = () => {
  if (!aplayerModulePromise) {
    aplayerModulePromise = Promise.all([
      import("@nova1751/aplayer"),
      import("@nova1751/aplayer/style.css"),
    ]).then(([module]) => module).catch((error) => {
      aplayerModulePromise = undefined;
      throw error;
    });
  }
  return aplayerModulePromise;
};

let musicWarmed = false;
/** 在悬停或聚焦音乐入口时静默预热前端分包与歌单，不触发播放也不弹出错误提示。 */
export function warmUpMusic(config: {
  songApi: string;
  songFallbackApi?: string;
  songServer: string;
  songType: string;
  songId: string;
}) {
  if (!import.meta.client || musicWarmed || !config.songId || !config.songApi) return;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (conn?.saveData || /2g/.test(conn?.effectiveType ?? "")) return;
  musicWarmed = true;
  void import("~/components/Music.vue").catch(() => {
    musicWarmed = false;
  });
  void loadAPlayerModule().catch(() => {
    musicWarmed = false;
  });
  void getPlayerList(
    config.songApi,
    config.songServer,
    config.songType,
    config.songId,
    config.songFallbackApi,
  ).catch(() => {
    musicWarmed = false;
  });
}

async function loadPlayerList(api: string, server: string, type: string, id: string): Promise<Song[]> {
  const endpoint = new URL(api, window.location.href);
  for (const [key, value] of Object.entries({ server, type, id }))
    endpoint.searchParams.set(key, value);
  const data = await fetchJSON<unknown>(endpoint.href, 8000);
  if (!Array.isArray(data)) throw new Error("歌单接口未返回有效数据");

  const playlist: Song[] = [];
  for (const entry of data) {
    if (!entry || typeof entry !== "object") continue;
    const track = entry as Record<string, unknown>;
    const url = mediaUrl(track.url, endpoint);
    if (!url) continue;
    const name = track.name || track.title;
    const artist = track.artist || track.author;
    playlist.push({
      name: typeof name === "string" ? name : "未知歌曲",
      artist: typeof artist === "string" ? artist : "未知歌手",
      album: typeof track.album === "string" ? track.album : undefined,
      url,
      cover: mediaUrl(track.cover, endpoint) || mediaUrl(track.pic, endpoint),
      lrc: mediaUrl(track.lrc, endpoint) || "data:text/plain,",
    });
  }
  if (!playlist.length) throw new Error("歌单没有可播放的直链");
  return playlist;
}

/** Probe an API URL without downloading audio. A redirect is healthy; refusals
 * must not be bypassed. The caller supplies the trusted configured API origin. */
export async function musicServiceUnavailable(media: string, api: string) {
  try {
    const target = new URL(media, window.location.href);
    const own = new URL(api, window.location.href);
    if (target.origin !== own.origin || target.pathname !== own.pathname) return false;
    try {
      const response = await fetch(target.href, { redirect: "manual", signal: AbortSignal.timeout(8000) });
      const unavailable = response.status >= 500;
      await response.body?.cancel();
      return unavailable;
    } catch { return true; }
  } catch { return false; }
}

/**
 * 一言
 */
export const getHitokoto = () => fetchJSON("https://v1.hitokoto.cn");

export function debounce<T extends (...args: any[]) => void>(fn: T, wait: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const wrapped = (...args: Parameters<T>) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
  wrapped.cancel = () => clearTimeout(timer);
  return wrapped;
}

export function throttle<T extends (...args: any[]) => void>(fn: T, wait: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let last = 0;
  return (...args: Parameters<T>) => {
    const remaining = wait - (Date.now() - last);
    if (remaining <= 0) {
      clearTimeout(timer);
      timer = undefined;
      last = Date.now();
      fn(...args);
    } else if (!timer) {
      timer = setTimeout(() => {
        timer = undefined;
        last = Date.now();
        fn(...args);
      }, remaining);
    }
  };
}
