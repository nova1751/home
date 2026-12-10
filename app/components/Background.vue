<template>
  <div :class="['cover', { show: store.backgroundShow, revealed: bgRevealed }]">
    <picture v-if="bgUrl" :key="bgUrl">
      <source v-if="bgUrl === defaultBg" :media="PORTRAIT_MEDIA" :srcset="portraitWallpaper(bgUrl)" />
      <img :src="bgUrl" class="bg" alt="cover" fetchpriority="high" @animationend="imgAnimationEnd" />
    </picture>
    <div :class="['gray', { hidden: store.backgroundShow || !wallpaperMaskActive }]" />
    <Transition name="fade" mode="out-in">
      <a
        v-if="store.backgroundShow && bgUrl && store.coverType !== '3'"
        class="down"
        :href="bgUrl ?? undefined"
        target="_blank"
      >
        下载壁纸
      </a>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { PORTRAIT_MEDIA, portraitWallpaper } from "~/utils/wallpaper";
import { IconError } from "~/utils/icons";

const store = useMainStore();
const bgUrl = ref<string | null>(null);
const bgRevealed = ref(false); // 淡入已完成
const mounted = ref(false);
const wallpaperMaskActive = computed(() => (mounted.value ? store.wallpaperMask : true));
const emit = defineEmits(["loadComplete"]);

// 默认壁纸数量（在 nuxt.config.ts 中配置）
const BG_COUNT = useRuntimeConfig().public.bgCount;
// 壁纸加载超时后先弹出欢迎提示，壁纸加载完成后再淡入
const BG_TIMEOUT = 2000;

let defaultBg = "";
let defaultBgIndex = 1;
let bingIndex = 0;
let loadTimer: ReturnType<typeof setTimeout> | undefined;
let welcomed = false;
let requestId = 0;
let wallpaperRequest: AbortController | undefined;

const releaseBg = (url: string | null) => {
  if (url?.startsWith("blob:")) URL.revokeObjectURL(url);
};

const selectBg = async (type: string, signal: AbortSignal) => {
  if (type === "1") {
    const day = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Shanghai" });
    return `https://bing.biturl.top/?resolution=1920&format=image&index=${bingIndex}&mkt=zh-CN&day=${day}`;
  }
  if (type === "2") {
    const response = await fetch(
      `https://v2.xxapi.cn/api/random4kPic?type=wallpaper&return=json&t=${Date.now()}`,
      { signal, credentials: "omit" },
    );
    if (!response.ok) throw new Error("Scenery API unavailable");
    const { data } = await response.json();
    if (typeof data !== "string" || new URL(data).protocol !== "https:")
      throw new Error("Invalid scenery URL");
    return data;
  }
  if (type === "3") {
    const size = window.matchMedia("(orientation: portrait)").matches ? "mb" : "pc";
    const response = await fetch(
      `https://rimg.zhuqiy.top/api/random?type=${size}&t=${Date.now()}`,
      { signal, credentials: "omit", cache: "no-store" },
    );
    if (!response.ok) throw new Error("Anime API unavailable");
    return URL.createObjectURL(await response.blob());
  }
  return defaultBg;
};

const decodeBg = async (url: string, signal: AbortSignal) => {
  signal.throwIfAborted();
  const image = new Image();
  const cancel = () => image.removeAttribute("src");
  signal.addEventListener("abort", cancel, { once: true });
  try {
    image.src = url;
    await image.decode();
    signal.throwIfAborted();
  } finally {
    signal.removeEventListener("abort", cancel);
  }
};

// Keep the current image visible until the next one is ready.
const changeBg = async (type: string) => {
  const id = ++requestId;
  wallpaperRequest?.abort();
  const controller = new AbortController();
  wallpaperRequest = controller;
  store.wallpaperStatus = "loading";
  const timeout = setTimeout(() => controller.abort(), 30000);
  let url = "";
  try {
    url = await selectBg(type, controller.signal);
    const displayUrl = url === defaultBg && matchMedia(PORTRAIT_MEDIA).matches ? portraitWallpaper(url) : url;
    await decodeBg(displayUrl, controller.signal);
    if (id !== requestId) {
      releaseBg(url);
      return;
    }
    const previous = bgUrl.value;
    bgUrl.value = url;
    store.wallpaperStatus = "ready";
    nextTick(() => releaseBg(previous));
    store.setImgLoadStatus(true);
  } catch {
    releaseBg(url);
    if (id !== requestId) return;
    if (!bgUrl.value && url !== defaultBg) {
      bgUrl.value = defaultBg;
    }
    store.setImgLoadStatus(true);
    store.wallpaperStatus = "error";
    welcome();
    if (!store.setOpenState)
      showToast({
        message: "壁纸加载失败",
        icon: IconError,
      });
  } finally {
    clearTimeout(timeout);
  }
};

// 触发加载完成事件（欢迎提示等），只触发一次
const welcome = () => {
  if (welcomed) return;
  welcomed = true;
  emit("loadComplete");
};

// 图片动画完成
const imgAnimationEnd = () => {
  clearTimeout(loadTimer);
  bgRevealed.value = true;
  welcome();
};

// 监听壁纸切换与手动换图
watch(
  [() => store.coverType, () => store.wallpaperRefresh],
  ([type, refresh], [prevType, prevRefresh]) => {
    const isRefresh = type === prevType && refresh !== prevRefresh;
    const shouldAdvance = isRefresh && store.wallpaperStatus !== "error";
    if (type !== prevType && type === "1") bingIndex = 0;
    if (shouldAdvance) {
      if (type === "0" && BG_COUNT > 1) {
        defaultBgIndex = (defaultBgIndex % BG_COUNT) + 1;
        defaultBg = `/images/background${defaultBgIndex}.webp`;
      } else if (type === "1") {
        bingIndex = (bingIndex + 1) % 8;
      }
    }
    void changeBg(type);
  },
);

onMounted(() => {
  mounted.value = true;
  // 优先使用 <head> 内联脚本已开始预加载的壁纸
  defaultBg =
    (window as { __BG__?: string }).__BG__ ||
    `/images/background${Math.floor(Math.random() * BG_COUNT) + 1}.webp`;
  const matchedIndex = Number(defaultBg.match(/background(\d+)\.webp$/)?.[1]);
  if (matchedIndex >= 1 && matchedIndex <= BG_COUNT) defaultBgIndex = matchedIndex;
  void changeBg(store.coverType);
  loadTimer = setTimeout(() => {
    store.setImgLoadStatus(true);
    welcome();
  }, BG_TIMEOUT);
});

onBeforeUnmount(() => {
  requestId++;
  wallpaperRequest?.abort();
  releaseBg(bgUrl.value);
  clearTimeout(loadTimer);
});
</script>

<style lang="scss" scoped>
.cover {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  z-index: -1;
  overflow: hidden;

  &.show {
    z-index: 1;
  }

  .bg {
    position: absolute;
    left: 0;
    top: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    // 从模糊占位图融入清晰壁纸；不逐帧计算模糊
    animation: wallpaper-in 1s var(--ease-out) both;
  }
  // 模糊占位图：缩略图由 <head> 内联脚本写入 --bg-thumb，首帧即可显示，壁纸淡入后移除
  &::before {
    content: "";
    position: absolute;
    // 向外扩出屏幕，遮住模糊后变透明的边缘（用定值，窄屏上比例放大不够）
    inset: -100px;
    background: var(--bg-thumb, none) center / cover no-repeat;
    // 竖屏上缩略图每像素约被拉到 50px，模糊要足够大，否则看得出方形色块
    filter: blur(40px);
  }
  &.revealed {
    &::before {
      display: none;
    }
    .bg {
      animation: none;
    }
  }
  .gray {
    opacity: 1;
    position: absolute;
    left: 0;
    top: 0;
    width: 100%;
    height: 100%;
    background-image:
      radial-gradient(rgba(0, 0, 0, 0) 0, rgba(0, 0, 0, 0.5) 100%),
      radial-gradient(rgba(0, 0, 0, 0) 33%, rgba(0, 0, 0, 0.3) 166%);

    transition: opacity 0.6s var(--ease-out);
    &.hidden {
      opacity: 0;
    }
  }
  .down {
    font-size: 15px;
    color: white;
    position: absolute;
    bottom: 30px;
    left: 0;
    right: 0;
    margin: 0 auto;
    padding: 0 20px;
    border-radius: 8px;
    background-color: #00000030;
    backdrop-filter: blur(10px);
    width: fit-content;
    height: 40px;
    display: flex;
    justify-content: center;
    align-items: center;
    transition:
      transform 0.25s var(--ease-out),
      background-color 0.2s var(--ease-out);
    &:hover {
      transform: scale(1.04);
      background-color: #00000060;
    }
    &:active {
      transform: scale(0.98);
    }
  }
}

@keyframes wallpaper-in {
  from {
    opacity: 0;
  }
}
</style>
