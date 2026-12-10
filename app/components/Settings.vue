<template>
  <div class="setting">
    <details name="settings" class="panel" open>
      <summary><span>个性壁纸</span><span class="arrow" aria-hidden="true">›</span></summary>
      <div class="body bg-set">
        <div class="radios bg-grid" role="radiogroup" aria-label="个性壁纸">
          <label v-for="[v, label] in WALLPAPERS" :key="v" class="radio" :class="{ on: store.coverType === v }">
            <input v-model="store.coverType" type="radio" name="cover-type" :value="v" />
            <span class="dot" aria-hidden="true" /><span>{{ label }}</span>
          </label>
        </div>
        <div class="bg-actions">
          <button
            :disabled="store.wallpaperStatus === 'loading'"
            type="button"
            class="refresh"
            @click="store.wallpaperRefresh++"
          >
            {{ store.wallpaperStatus === "loading" ? "正在换图…" : store.wallpaperStatus === "error" ? "重新加载" : "换一张壁纸" }}
          </button>
          <button
            type="button"
            class="refresh"
            @click="store.enterWallpaperPreview()"
          >
            预览壁纸
          </button>
        </div>
        <span role="status" class="status">{{ store.wallpaperStatus === "error" ? "加载失败，已保留当前壁纸" : "" }}</span>
      </div>
    </details>

    <details name="settings" class="panel">
      <summary><span>界面外观</span><span class="arrow" aria-hidden="true">›</span></summary>
      <div class="body">
        <div v-for="sw in appearanceSwitches" :key="sw.label" class="item">
          <span>{{ sw.label }}</span>
          <button
            type="button"
            role="switch"
            class="switch"
            :class="{ on: sw.on() }"
            :aria-checked="sw.on()"
            :aria-label="sw.label"
            @click="sw.toggle()"
          >
            <span class="thumb" />
            <Icon class="prompt" :icon="sw.on() ? IconCheckSmall : IconCloseSmall" :size="12" aria-hidden="true" />
          </button>
        </div>
      </div>
    </details>

    <details name="settings" class="panel">
      <summary><span>音乐播放器</span><span class="arrow" aria-hidden="true">›</span></summary>
      <div class="body">
        <div v-for="sw in playerSwitches" :key="sw.label" class="item">
          <span>{{ sw.label }}</span>
          <button
            type="button"
            role="switch"
            class="switch"
            :class="{ on: sw.on() }"
            :aria-checked="sw.on()"
            :aria-label="sw.label"
            @click="sw.toggle()"
          >
            <span class="thumb" />
            <Icon class="prompt" :icon="sw.on() ? IconCheckSmall : IconCloseSmall" :size="12" aria-hidden="true" />
          </button>
        </div>
        <div class="item">
          <span>循环模式</span>
          <div class="radios" role="radiogroup" aria-label="循环模式">
            <label v-for="[v, label] in LOOPS" :key="v" class="radio sm" :class="{ on: store.playerLoop === v }">
              <input v-model="store.playerLoop" type="radio" name="player-loop" :value="v" />
              <span class="dot" aria-hidden="true" /><span>{{ label }}</span>
            </label>
          </div>
        </div>
      </div>
    </details>
  </div>
</template>

<script setup lang="ts">
import { IconCloseSmall } from "~/utils/icons";
import { IconCheckSmall } from "~/utils/icons-lazy";

const store = useMainStore();
const WALLPAPERS = [["0", "默认壁纸"], ["1", "每日一图"], ["2", "随机风景"], ["3", "随机动漫"]] as const;
const LOOPS = [["all", "列表"], ["one", "单曲"], ["none", "不循环"]] as const;
const finePointer = ref(false);
onMounted(() => {
  finePointer.value = window.matchMedia("(pointer: fine)").matches;
});

const appearanceSwitches = computed(() => [
  { label: "底栏背景模糊", on: () => store.footerBlur, toggle: () => (store.footerBlur = !store.footerBlur) },
  { label: "壁纸暗角遮罩", on: () => store.wallpaperMask, toggle: () => (store.wallpaperMask = !store.wallpaperMask) },
  ...(finePointer.value
    ? [{ label: "自定义鼠标", on: () => store.customCursor, toggle: () => (store.customCursor = !store.customCursor) }]
    : []),
]);
const playerSwitches = [
  { label: "底栏歌词显示", on: () => store.playerLrcShow, toggle: () => (store.playerLrcShow = !store.playerLrcShow) },
  { label: "随机播放", on: () => store.playerOrder === "random", toggle: () => (store.playerOrder = store.playerOrder === "random" ? "list" : "random") },
];
</script>

<style lang="scss" scoped>
.setting {
  border-radius: 8px;
  overflow: hidden;

  .panel {
    background: #ffffff10;
    summary {
      list-style: none;
      height: 48px;
      padding: 0 18px;
      background: #ffffff30;
      font-size: 15px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      cursor: pointer;
      &::-webkit-details-marker { display: none; }
      &:focus-visible { outline: 2px solid currentColor; outline-offset: -2px; }
      .arrow { font-size: 18px; transition: transform 0.25s var(--ease-out); }
    }
    &[open] summary .arrow { transform: rotate(90deg); }
    .body {
      padding: 20px;
      @media (max-width: 720px) { padding: 14px; }
    }
  }

  .item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
    min-height: 36px;
    font-size: 14px;
    & + .item { margin-top: 8px; }
  }

  .radios {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    &.bg-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); width: 100%; }
  }

  .radio {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 8px 12px;
    border-radius: 8px;
    background: #ffffff26;
    border: 2px solid transparent;
    font-size: 14px;
    cursor: pointer;
    transition: background-color 0.2s var(--ease-out), border-color 0.2s var(--ease-out);
    input { position: absolute; opacity: 0; width: 1px; height: 1px; }
    .dot {
      width: 14px;
      height: 14px;
      border-radius: 50%;
      border: 2px solid #eee;
      background: #ffffff06;
      display: grid;
      place-items: center;
      &::after { content: ""; width: 6px; height: 6px; border-radius: 50%; background: #fff; scale: 0; transition: scale 0.15s var(--ease-out); }
    }
    &.on {
      background: #ffffff06;
      border-color: #eee;
      .dot { background: #ffffff30; border-color: #fff; &::after { scale: 1; } }
    }
    &:has(:focus-visible) { outline: 2px solid currentColor; outline-offset: 2px; }
    &.sm { padding: 4px 10px; border-radius: 5px; font-size: 12px; .dot { width: 12px; height: 12px; } }
  }

  .switch {
    position: relative;
    width: 40px;
    height: 20px;
    border: 0;
    border-radius: 999px;
    background: #ffffff30;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    transition: background-color 0.2s;
    .thumb { position: absolute; left: 2px; width: 16px; height: 16px; border-radius: 50%; background: #fff; transition: translate 0.2s; }
    .prompt { position: absolute; right: 5px; pointer-events: none; }
    &.on {
      background: #409eff;
      .thumb { translate: 20px 0; }
      .prompt { right: auto; left: 5px; }
    }
    &:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
  }

  .bg-actions {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    margin-top: 10px;
  }

  .refresh {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 36px;
    padding: 0 12px;
    font: inherit;
    font-size: 14px;
    background: #ffffff26;
    border: 0;
    border-radius: 8px;
    cursor: pointer;
    transition: background-color 0.2s var(--ease-out);
    &:hover:enabled { background: #ffffff38; }
    &:disabled { cursor: wait; opacity: 0.7; }
    &:active:enabled { background: #ffffff48; }
    &:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
  }

  .status:not(:empty) { display: block; margin-top: 8px; text-align: center; }
}
</style>
