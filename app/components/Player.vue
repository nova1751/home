<template>
  <div ref="container"></div>
</template>

<script setup lang="ts">
import type APlayer from "@nova1751/aplayer";
import { bindLyricClock } from "~/utils/lyric-clock";
import { IconMusicOne } from "~/utils/icons";
import { IconPlayWrong } from "~/utils/icons-lazy";
import {
  getPlayerList,
  HttpRequestError,
  loadAPlayerModule,
  musicServiceUnavailable,
} from "~/utils/api";

const store = useMainStore();
const container = ref<HTMLElement | null>(null);
let player: APlayer | undefined;

const props = defineProps({
  // 主题色
  theme: { type: String, default: "#efefef" },
  // 默认音量
  volume: {
    type: Number,
    default: 0.7,
    validator: (value: number) => value >= 0 && value <= 1,
  },
  // 歌曲 API 地址
  songApi: { type: String, required: true },
  songFallbackApi: { type: String, default: "" },
  // 歌曲服务器 ( netease-网易云, tencent-qq音乐 )
  songServer: { type: String, default: "netease" },
  // 播放类型 ( song-歌曲, playlist-播放列表, album-专辑, search-搜索, artist-艺术家 )
  songType: { type: String, default: "playlist" },
  // id
  songId: { type: String, default: "7452421335" },
  // 列表是否默认折叠
  listFolded: { type: Boolean, default: false },
  // 列表最大高度
  listMaxHeight: { type: Number, default: 420 },
});

const listHeight = computed(() => props.listMaxHeight + "px");

let mounted = false;
let loading = false;
let retryTimer: ReturnType<typeof setTimeout> | undefined;

function connect(instance: APlayer) {
  let announcedTrack: APlayer["currentTrack"] = null;
  instance.on("play", () => store.setPlayerState(false));
  instance.on("playing", () => {
    const track = instance.currentTrack;
    if (!track || announcedTrack === track) return;
    announcedTrack = track;
    store.setPlayerData(track.name, track.artist);
    showToast({ message: track.name + " - " + track.artist, grouping: true, icon: IconMusicOne });
  });
  instance.on("pause", () => {
    announcedTrack = null;
    store.setPlayerState(true);
  });
  instance.on("trackchange", ({ track }) => {
    if (track) store.setPlayerData(track.name, track.artist);
  });
  instance.on("error", () => {
    void loadMusicError(instance);
  });

  const lrc = instance.lrc;
  if (lrc) {
    const syncLine = () => {
      const line = lrc.current[lrc.index]?.[1] ?? "";
      store.setPlayerLrc(
        line === "Loading" ? "歌词加载中" : line === "Not available" ? "歌词加载失败" : line,
      );
    };
    // Remote lyrics can arrive while playback is paused, between clock events.
    const observer = new MutationObserver(syncLine);
    observer.observe(lrc.container, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class"],
    });
    instance.on("destroy", () => observer.disconnect());
    bindLyricClock(
      instance,
      () => lrc.current,
      () => {
        lrc.update();
        syncLine();
      },
    );
    syncLine();
  }
}

const loadPlaylist = async (allowAutomaticRetry: boolean) => {
  if (loading || !mounted || player) return;
  loading = true;
  try {
    const [list, { default: Player }] = await Promise.all([
      getPlayerList(
        props.songApi,
        props.songServer,
        props.songType,
        props.songId,
        props.songFallbackApi,
      ),
      loadAPlayerModule(),
    ]);
    if (!mounted || !container.value) return;
    const instance = new Player({
      container: container.value,
      audio: list,
      gapless: props.songType === "album" || props.songType === "playlist",
      playOnSkip: true,
      preload: "none",
      theme: props.theme,
      volume: props.volume,
      loop: store.playerLoop,
      order: store.playerOrder,
      listFolded: props.listFolded,
      listMaxHeight: listHeight.value,
      lrcType: 3,
    });
    player = instance;
    // The homepage stores volume, including mute, with the rest of its settings.
    instance.volume(props.volume, true);
    connect(instance);
    store.musicIsOk = true;
    store.musicLoadFailed = false;
    if (store.musicListShow) instance.list.show();
    if (store.pendingPlayToggle) {
      store.pendingPlayToggle = false;
      instance.play();
    }
  } catch (err) {
    if (!mounted) return;
    store.musicIsOk = false;
    store.musicLoadFailed = true;
    const isClientError = err instanceof HttpRequestError && err.status >= 400 && err.status < 500;
    if (allowAutomaticRetry && !isClientError) {
      store.musicRetrying = true;
      retryTimer = setTimeout(() => {
        retryTimer = undefined;
        loading = false;
        void loadPlaylist(false);
      }, 2000);
      return;
    }
    store.pendingPlayToggle = false;
    console.error("播放器加载失败：", err);
    showToast({
      message: "播放器加载失败",
      grouping: true,
      icon: IconPlayWrong,
    });
  } finally {
    if (mounted && retryTimer === undefined) {
      loading = false;
      store.musicRetrying = false;
    }
  }
};

const retryLoad = () => {
  if (loading || !mounted) return;
  store.musicRetrying = true;
  void loadPlaylist(false);
};

onMounted(() => {
  mounted = true;
  store.musicIsOk = false;
  store.musicLoadFailed = false;
  store.musicRetrying = false;
  void loadPlaylist(true);
});

onBeforeUnmount(() => {
  mounted = false;
  clearTimeout(retryTimer);
  player?.destroy();
  player = undefined;
  store.setPlayerState(true);
  store.musicIsOk = false;
  store.musicRetrying = false;
});

watch(
  () => [store.playerOrder, store.playerLoop] as const,
  ([order, loop]) => {
    if (!player) return;
    player.options.order = order;
    player.options.loop = loop;
    player.albumAudio?.refreshNext();
  },
);

function playToggle() {
  if (!player) return false;
  player.toggle();
  return true;
}

function changeVolume(value: number) {
  player?.volume(value, true);
}

function changeSong(type: number) {
  if (!player) return;
  if (type === 0) player.skipBack();
  else player.skipForward();
  if (player.paused) player.play();
}

function showList() {
  player?.list.show();
}

let recoveryAttempted = false;
async function loadMusicError(instance: APlayer) {
  const track = instance.currentTrack;
  if (!track) return;
  const stillCurrent = () => player === instance && instance.currentTrack === track;
  if (!recoveryAttempted && props.songFallbackApi) {
    recoveryAttempted = true;
    const resume = store.playerState;
    try {
      if (await musicServiceUnavailable(track.url, props.songApi)) {
        const alternate = await getPlayerList(
          props.songFallbackApi,
          props.songServer,
          props.songType,
          props.songId,
          "",
          false,
        );
        if (!stillCurrent()) {
          recoveryAttempted = false;
          return;
        }
        instance.list.clear();
        instance.list.add(alternate);
        if (resume) instance.play();
        showToast({ message: "音乐服务暂不可用，已切换原来的接口", grouping: true });
        return;
      }
      recoveryAttempted = false;
    } catch {
      // Attempt a failed fallback only once for this track.
    }
  }
  if (!stillCurrent()) return;
  showToast({ message: "播放歌曲出现错误", grouping: true, duration: 2000, icon: IconPlayWrong });
}

defineExpose({ playToggle, changeVolume, changeSong, showList, retryLoad });
</script>

<style lang="scss" scoped>
.aplayer {
  flex: 1;
  width: 100%;
  display: flex;
  flex-direction: column;
  min-height: 0;
  color: inherit;
  background: transparent;
  border-radius: 6px;
  font-family: "HarmonyOS_Regular", sans-serif !important;
  // The homepage presents playback messages through its own toast.
  :deep(.aplayer-notice) {
    display: none;
  }
  :deep(.aplayer-body) {
    // This skin renders lyrics and titles here and supplies transport controls outside the panel.
    flex: none;
    display: block;
    background-color: transparent;
    .aplayer-pic {
      display: none;
    }
    .aplayer-info {
      display: block;
      margin-left: 0;
      height: 90px;
      background-color: #ffffff40;
      border-color: transparent !important;
      .aplayer-music {
        flex-grow: initial;
        margin-bottom: 2px;
        overflow: initial;
        .aplayer-title {
          font-size: 16px;
          margin-right: 6px;
        }
        .aplayer-author {
          color: #efefef;
        }
      }
      .aplayer-lrc {
        text-align: left;
        margin: 7px 0 6px 6px;
        &::before,
        &::after {
          display: none;
        }
        .aplayer-lrc-contents {
          transition: transform 0.15s ease-out;
        }
        p {
          transition: opacity 0.15s ease-out;
          color: #efefef;
          overflow-wrap: anywhere;
        }
        .aplayer-lrc-current {
          font-size: 0.95rem;
        }
      }
      .aplayer-controller {
        display: none;
      }
    }
  }
  :deep(.aplayer-list) {
    flex: 1;
    min-height: 0;
    height: auto;
    margin-top: 8px;
    background-color: transparent;
    // The dialog animates the whole panel. The list needs its final height for scroll positioning.
    transition: none;
    &:not(.aplayer-list-hide) {
      max-height: none !important;
    }
    ol {
      height: 100%;
      max-height: 100% !important; // APlayer sets a fixed maximum inline.
      &::-webkit-scrollbar-track {
        background-color: transparent;
      }
      li {
        display: flex;
        align-items: center;
        box-sizing: border-box;
        height: 33px;
        border-color: transparent;
        &.aplayer-list-light {
          background: #ffffff40;
          border-radius: 6px;
        }
        transition: background-color 0.2s var(--ease-out);
        &:hover {
          background: #ffffff26 !important;
          border-radius: 6px !important;
        }
        .aplayer-list-index {
          flex: none;
          font-variant-numeric: tabular-nums;
        }
        .aplayer-list-title {
          min-width: 0;
        }
        .aplayer-list-select {
          display: block;
          max-width: 100%;
          text-align: start;
        }
        .aplayer-list-author {
          flex: none;
          max-width: 45%;
          margin-inline-start: auto;
          padding-inline-start: 8px;
        }
        .aplayer-list-select,
        .aplayer-list-author {
          overflow: hidden;
          white-space: nowrap;
          text-overflow: ellipsis;
        }
        .aplayer-list-index,
        .aplayer-list-author {
          color: #efefef;
        }
      }
    }
  }
}
</style>
