import { reactive, watch } from "vue";

export type PlayerLoop = "all" | "one" | "none";
export type PlayerOrder = "list" | "random";

const STORAGE_KEY = "data";
const PERSIST_KEYS = [
  "coverType", "musicVolume", "playerLrcShow", "footerBlur", "wallpaperMask", "customCursor",
  "playerLoop", "playerOrder", "persistVersion",
] as const;

function buildStore() {
  const store = reactive({
    imgLoadStatus: false,
    innerWidth: null as number | null,
    coverType: "0",
    wallpaperStatus: "ready" as "loading" | "ready" | "error",
    wallpaperRefresh: 0,
    musicLoaded: false,
    pendingPlayToggle: false,
    musicIsOk: false,
    musicLoadFailed: false,
    musicRetrying: false,
    musicVolume: 0.7,
    musicOpenState: false,
    musicListShow: false,
    backgroundShow: false,
    backgroundReturnDialog: null as "settings" | "playlist" | null,
    boxOpenState: false,
    mobileOpenState: false,
    mobileFuncState: false,
    setOpenState: false,
    playerState: false,
    playerTitle: null as string | null,
    playerArtist: null as string | null,
    playerLrc: "歌词加载中",
    playerLrcShow: true,
    footerBlur: true,
    wallpaperMask: true,
    customCursor: true,
    playerLoop: "all" as PlayerLoop,
    playerOrder: "list" as PlayerOrder,
    persistVersion: 2,
    get getPlayerLrc() { return this.playerLrc; },
    get getPlayerData() { return { name: this.playerTitle, artist: this.playerArtist }; },
    toggleMobileWidgets() {
      this.mobileFuncState = !this.mobileFuncState;
      if (this.mobileFuncState) this.musicOpenState = false;
    },
    setInnerWidth(value: number) {
      this.innerWidth = value;
      if (value > 720) this.mobileOpenState = false;
      if (value > 910) this.mobileFuncState = false;
    },
    setPlayerState(paused: boolean) { this.playerState = !paused; },
    setPlayerLrc(value: string) { this.playerLrc = value; },
    setPlayerData(title: string, artist: string) { this.playerTitle = title; this.playerArtist = artist; },
    setImgLoadStatus(value: boolean) { this.imgLoadStatus = value; },
    enterWallpaperPreview() {
      if (this.backgroundShow) return;
      if (this.setOpenState) {
        this.backgroundReturnDialog = "settings";
        this.setOpenState = false;
      } else if (this.musicListShow) {
        this.backgroundReturnDialog = "playlist";
        this.musicListShow = false;
      } else {
        this.backgroundReturnDialog = null;
      }
      this.backgroundShow = true;
    },
    exitWallpaperPreview() {
      if (!this.backgroundShow) return;
      this.backgroundShow = false;
      const target = this.backgroundReturnDialog;
      this.backgroundReturnDialog = null;
      if (target === "settings") this.setOpenState = true;
      else if (target === "playlist") this.musicListShow = true;
    },
    toggleWallpaperPreview() {
      if (this.backgroundShow) this.exitWallpaperPreview();
      else this.enterWallpaperPreview();
    },
  });

  if (import.meta.client) {
    const saveState = () => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(PERSIST_KEYS.map((k) => [k, store[k]]))));
      } catch { /* ignore */ }
    };

    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") as Record<string, unknown>;
      if (typeof raw.coverType === "string" && ["0", "1", "2", "3"].includes(raw.coverType)) {
        store.coverType = raw.coverType;
      }
      if (typeof raw.musicVolume === "number" && Number.isFinite(raw.musicVolume)) {
        store.musicVolume = Math.min(1, Math.max(0, raw.musicVolume));
      }
      if (typeof raw.playerLrcShow === "boolean") store.playerLrcShow = raw.playerLrcShow;
      if (typeof raw.footerBlur === "boolean") store.footerBlur = raw.footerBlur;
      if (typeof raw.wallpaperMask === "boolean") store.wallpaperMask = raw.wallpaperMask;
      if (typeof raw.customCursor === "boolean") store.customCursor = raw.customCursor;
      if (raw.playerLoop === "all" || raw.playerLoop === "one" || raw.playerLoop === "none") {
        store.playerLoop = raw.playerLoop;
      }
      if (raw.playerOrder === "list" || raw.playerOrder === "random") {
        store.playerOrder = raw.playerOrder;
      }
      if (!("persistVersion" in raw)) {
        if (raw.musicVolume === 0) store.musicVolume = 0.7;
        store.persistVersion = 2;
        if (Object.keys(raw).length > 0) saveState();
      } else {
        store.persistVersion = 2;
      }
    } catch { /* ignore */ }

    watch(() => PERSIST_KEYS.map((k) => store[k]), saveState, { flush: "post" });
  }
  return store;
}

type MainStore = ReturnType<typeof buildStore>;
let clientStore: MainStore | undefined;

export function useMainStore(): MainStore {
  if (import.meta.client) return (clientStore ??= buildStore());
  const nuxtApp = useNuxtApp() as Record<string, unknown>;
  return (nuxtApp._mainStore ??= buildStore()) as MainStore;
}

const SPACE_INTERACTIVE_SELECTOR =
  "input, textarea, select, button, summary, a[href], dialog, [role='button'], [role='switch'], [contenteditable=''], [contenteditable='true']";

export function shouldIgnorePlayShortcut(e: KeyboardEvent, store: { setOpenState: boolean }): boolean {
  if (e.code !== "Space" || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return true;
  if (store.setOpenState) return true;
  const target = e.target as HTMLElement | null;
  return !!target?.closest(SPACE_INTERACTIVE_SELECTOR);
}
