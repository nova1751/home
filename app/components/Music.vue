<template>
  <!-- 音乐控制面板 -->
  <div
    v-show="store.musicOpenState"
    id="music-controls"
    class="music"
    :inert="!store.musicOpenState"
    @mouseenter="volumeHovered = true"
    @mouseleave="volumeHovered = false"
    @focusin="onMusicFocusIn"
    @focusout="onMusicFocusOut"
  >
    <div class="btns">
      <button type="button" @click="store.musicListShow = true">音乐列表</button>
      <button type="button" @click="store.musicOpenState = false">回到一言</button>
    </div>
    <div class="control">
      <button type="button" aria-label="上一首" @click="changeMusicIndex(0)">
        <Icon :icon="IconGoStart" :size="30" color="#efefef" aria-hidden="true" />
      </button>
      <button type="button" class="state" :aria-label="store.playerState ? '暂停' : '播放'" @click="changePlayState">
        <Icon v-show="!store.playerState" :icon="IconPlayOne" :size="50" color="#efefef" aria-hidden="true" />
        <Icon v-show="store.playerState" :icon="IconPause" :size="50" color="#efefef" aria-hidden="true" />
      </button>
      <button type="button" aria-label="下一首" @click="changeMusicIndex(1)">
        <Icon :icon="IconGoEnd" :size="30" color="#efefef" aria-hidden="true" />
      </button>
    </div>
    <div class="menu">
      <div
        v-show="!volumeShow || store.musicLoadFailed || store.musicRetrying"
        class="name"
        :class="{ 'retry-status': store.musicLoadFailed && !store.musicRetrying }"
      >
        <span role="status" aria-live="polite">{{ playerStatus }}</span>
        <button
          v-if="store.musicLoadFailed && !store.musicRetrying"
          type="button"
          class="retry"
          aria-label="重新加载音乐"
          @click="playerRef?.retryLoad()"
        >重试</button>
      </div>
      <div v-show="volumeShow && !store.musicLoadFailed && !store.musicRetrying" class="volume">
        <div class="icon">
          <Icon
            :icon="volumeNum === 0 ? IconVolumeMute : volumeNum < 0.7 ? IconVolumeSmall : IconVolumeNotice"
            :size="24"
            color="#efefef"
            aria-hidden="true"
          />
        </div>
        <input
          v-model.number="volumeNum"
          type="range"
          class="volume-slider"
          aria-label="音量"
          min="0"
          max="1"
          step="0.01"
          :style="{ '--fill': `${Math.round(volumeNum * 100)}%` }"
        />
      </div>
    </div>
  </div>
  <!-- 音乐列表弹窗 -->
  <Teleport to="#teleports">
    <Transition name="dialog-backdrop" @after-leave="finishPlaylistClose">
      <dialog
        v-show="store.musicListShow"
        ref="playlistDialog"
        class="music-list"
        aria-label="音乐列表"
        @keydown.tab="cyclePlaylistFocus"
        @cancel.prevent="store.musicListShow = false"
        @click.self="store.musicListShow = false"
      >
        <Transition name="dialog-pop">
          <div v-show="store.musicListShow" class="list" @click.stop>
            <button
              class="close"
              type="button"
              aria-label="关闭音乐列表"
              @click="store.musicListShow = false"
            >
              <Icon :icon="IconCloseOne" :size="26" color="#ffffffb0" aria-hidden="true" />
            </button>
            <div v-if="!store.musicIsOk" class="list-state" role="status" aria-live="polite">
              <p class="list-status">{{ playerStatus }}</p>
              <div v-if="store.musicLoadFailed && !store.musicRetrying" class="list-actions">
                <button
                  type="button"
                  class="list-action"
                  aria-label="重新加载音乐"
                  @click="playerRef?.retryLoad()"
                >重试</button>
                <a
                  v-if="musicFallbackLink"
                  class="list-action"
                  :href="musicFallbackLink"
                  target="_blank"
                  rel="noopener"
                >打开原音乐链接</a>
              </div>
            </div>
            <Player
              ref="playerRef"
              :song-api="playerData.api"
              :song-fallback-api="config.songFallbackApi"
              :song-server="playerData.server"
              :song-type="playerData.type"
              :song-id="playerData.id"
              list-folded
              :volume="volumeNum"
            />
          </div>
        </Transition>
      </dialog>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import {
  IconCloseOne,
  IconGoEnd,
  IconGoStart,
  IconPause,
  IconPlayOne,
  IconVolumeMute,
  IconVolumeNotice,
  IconVolumeSmall,
} from "~/utils/icons-lazy";
import siteLinks from "~/assets/data/siteLinks.json";
import { promoteCursorLayer } from "~/utils/cursor";

const store = useMainStore();
const config = useRuntimeConfig().public;
const musicFallbackLink = siteLinks.find((item) => item.name === "音乐")?.link ?? "";

// 音量条数据
const volumeHovered = ref(false);
const volumeFocused = ref(false);
const volumeShow = computed(() => volumeHovered.value || volumeFocused.value);
const onMusicFocusIn = (event: FocusEvent) => {
  if ((event.target as HTMLElement | null)?.matches(":focus-visible")) volumeFocused.value = true;
};
const onMusicFocusOut = (event: FocusEvent) => {
  const next = event.relatedTarget;
  if (!(next instanceof Node) || !(event.currentTarget as HTMLElement).contains(next)) {
    volumeFocused.value = false;
  }
};
const volumeNum = computed({
  get: () => store.musicVolume,
  set: (value: number) => (store.musicVolume = value),
});

// 播放列表数据
const playerRef = ref<{
  playToggle: () => boolean;
  changeVolume: (value: number) => void;
  changeSong: (type: number) => void;
  showList: () => void;
  retryLoad: () => void;
} | null>(null);
const playerData = {
  api: config.songApi,
  server: config.songServer,
  type: config.songType,
  id: config.songId,
};

const playerStatus = computed(() => {
  if (store.musicRetrying) return "正在重试…";
  if (!store.musicIsOk) return store.musicLoadFailed ? "歌单暂不可用" : "歌单加载中";
  const { name, artist } = store.getPlayerData;
  return name ? name + " - " + artist : "未播放音乐";
});

const playlistDialog = ref<HTMLDialogElement | null>(null);
const cyclePlaylistFocus = (event: KeyboardEvent) => {
  const controls = Array.from(playlistDialog.value!.querySelectorAll<HTMLElement>(
    "button:enabled, a[href], input:enabled, [tabindex]",
  )).filter((el) => el.tabIndex >= 0 && el.getClientRects().length > 0);
  const first = controls[0];
  const last = controls.at(-1);
  if (event.target === (event.shiftKey ? first : last)) {
    event.preventDefault();
    (event.shiftKey ? last : first)?.focus();
  }
};
const finishPlaylistClose = () => {
  if (!store.musicListShow) playlistDialog.value?.close();
};

watch(
  [playlistDialog, () => store.musicListShow],
  async ([dialog, open]) => {
    if (dialog && open && !dialog.open) {
      dialog.showModal();
      promoteToastLayer();
      promoteCursorLayer();
      playerRef.value?.showList();
      await nextTick();
      if (dialog.open && !dialog.contains(document.activeElement)) {
        dialog.querySelector<HTMLButtonElement>(".close")?.focus({ preventScroll: true });
      }
    }
  },
  { flush: "post" },
);

// 音乐播放暂停：若播放器实例仍在加载，登记待播放请求，待 Player 挂载就绪后再消费
const changePlayState = () => {
  if (!playerRef.value?.playToggle()) {
    if (!store.musicLoadFailed) store.pendingPlayToggle = true;
  }
};

// 音乐上下曲
const changeMusicIndex = (type: number) => {
  playerRef.value?.changeSong(type);
};

// 空格键播放 / 暂停
const onKeydown = (e: KeyboardEvent) => {
  if (shouldIgnorePlayShortcut(e, store)) return;
  if (store.musicLoadFailed && !store.musicIsOk) return;
  e.preventDefault();
  changePlayState();
};

onMounted(() => {
  window.addEventListener("keydown", onKeydown);
});

onBeforeUnmount(() => {
  window.removeEventListener("keydown", onKeydown);
});

// 监听音量变化
watch(volumeNum, (value) => {
  playerRef.value?.changeVolume(value);
});
</script>

<style lang="scss" scoped>
.music {
  width: 100%;
  height: 100%;
  padding: 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-direction: column;

  .btns {
    display: flex;
    align-items: center;
    margin-bottom: 6px;
    button {
      background: #ffffff26;
      border: 0;
      color: inherit;
      cursor: pointer;
      font: inherit;
      line-height: 22px;
      padding: 2px 8px;
      border-radius: 6px;
      margin: 0 6px;
      text-overflow: ellipsis;
      overflow: hidden;
      white-space: nowrap;
      transition: background-color 0.3s;
      &:hover { background: #ffffff4d; }
      &:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
    }
  }
  .control {
    display: flex;
    align-items: center;
    justify-content: space-evenly;
    width: 100%;
    button {
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 0;
      border: 0;
      background: transparent;
      color: inherit;
      cursor: pointer;
      &:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; border-radius: 6px; }
    }
    .state .i-icon { width: 50px; height: 50px; }
    .i-icon {
      width: 36px;
      height: 36px;
      border-radius: 6px;
      transition: transform 0.3s, background-color 0.3s;
      &:hover { background: #ffffff33; }
      &:active { transform: scale(0.95); }
    }
  }
  .menu {
    height: 36px;
    width: 100%;
    line-height: 26px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    .name {
      width: 100%;
      text-align: center;
      text-overflow: ellipsis;
      overflow: hidden;
      white-space: nowrap;
      animation: fade 0.3s;
      &.retry-status {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
      }
      .retry {
        min-height: 36px;
        padding: 2px 8px;
        border: 0;
        border-radius: 6px;
        background: #ffffff26;
        color: inherit;
        cursor: pointer;
        font: inherit;
        transition: background-color 0.3s;
        &:hover { background: #ffffff4d; }
        &:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
      }
    }
    .volume {
      width: 100%;
      padding: 0 12px;
      display: flex;
      align-items: center;
      gap: 12px;
      animation: fade 0.3s;
      .volume-slider {
        flex: 1;
        height: 6px;
        margin-right: 12px;
        border-radius: 999px;
        appearance: none;
        background: linear-gradient(to right, #efefef var(--fill, 70%), #ffffff40 var(--fill, 70%));
        cursor: pointer;
        &::-webkit-slider-thumb {
          appearance: none;
          width: 16px;
          height: 16px;
          border-radius: 50%;
          border: 2px solid #efefef;
          background: #fff;
          transition: transform 0.2s;
        }
        &::-moz-range-thumb {
          width: 16px;
          height: 16px;
          border-radius: 50%;
          border: 2px solid #efefef;
          background: #fff;
          transition: transform 0.2s;
        }
        &:hover::-webkit-slider-thumb { transform: scale(1.15); }
        &:hover::-moz-range-thumb { transform: scale(1.15); }
        &:focus-visible { outline: 2px solid currentColor; outline-offset: 4px; }
      }
    }
  }
}
.music-list {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: 0;
  border: 0;
  background-color: var(--dialog-backdrop);
  backdrop-filter: blur(20px);
  &[open] {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    place-items: center;
  }
  &::backdrop { background: transparent; }
  .list {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    width: min(86vw, 760px);
    height: min(88dvh, 880px, calc(100dvh - 24px));
    padding: 52px 36px 28px;
    background: var(--dialog-bg);
    border-radius: var(--dialog-radius);
    z-index: 999;
    @media (max-width: 720px) {
      width: calc(100% - 1.5rem - env(safe-area-inset-left) - env(safe-area-inset-right));
      height: min(86dvh, 720px, calc(100dvh - 24px));
      padding: 48px 18px 18px;
    }
    @media (max-height: 500px) {
      height: calc(100dvh - 20px);
      padding: 44px 20px 14px;
    }
    .close {
      position: absolute;
      top: 12px;
      right: 12px;
      width: 36px;
      height: 36px;
      display: grid;
      place-items: center;
      padding: 0;
      border: 0;
      border-radius: 6px;
      background: transparent;
      cursor: pointer;
      transition: transform 0.25s var(--ease-out);
      &:hover { transform: scale(1.15); }
      &:active { transform: scale(0.95); }
      &:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
    }
    .list-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 14px;
      padding: 24px;
      text-align: center;
      color: #efefef;
      .list-status {
        font-size: 1.05rem;
      }
      .list-actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 10px;
      }
      .list-action {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-height: 36px;
        padding: 4px 14px;
        border: 0;
        border-radius: 6px;
        background: #ffffff26;
        color: inherit;
        cursor: pointer;
        font: inherit;
        text-decoration: none;
        transition: background-color 0.3s;
        &:hover { background: #ffffff4d; }
        &:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
      }
    }
  }
}

.dialog-backdrop-enter-active {
  transition: opacity var(--dialog-enter) var(--ease-out);
}
.dialog-backdrop-leave-active {
  transition: opacity var(--dialog-leave) var(--ease-out);
}
.dialog-backdrop-enter-from,
.dialog-backdrop-leave-to {
  opacity: 0;
}

.dialog-pop-enter-active {
  transition:
    opacity var(--dialog-enter) var(--ease-out),
    translate var(--dialog-enter) var(--ease-out),
    scale var(--dialog-enter) var(--ease-out);
}
.dialog-pop-leave-active {
  transition:
    opacity var(--dialog-leave) var(--ease-out),
    translate var(--dialog-leave) var(--ease-out),
    scale var(--dialog-leave) var(--ease-out);
}
.dialog-pop-enter-from,
.dialog-pop-leave-to {
  opacity: 0;
  translate: 0 12px;
  scale: 0.97;
}
</style>
