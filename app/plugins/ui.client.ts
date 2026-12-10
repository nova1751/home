import cursorInit from "~/utils/cursor";

const FONT_CSS = "https://s1.hdslb.com/bfs/static/jinkela/long/font/regular.css";

// 仅客户端运行的全局交互
export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.hook("app:mounted", () => {
    const store = useMainStore();
    const config = useRuntimeConfig().public;

    // 字体分片很多，页面加载完再请求，不与首屏资源争抢带宽（font-display: swap）
    const loadFont = () => {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = FONT_CSS;
      link.fetchPriority = "low";
      document.head.append(link);
    };
    if (document.readyState === "complete") loadFont();
    else window.addEventListener("load", loadFont, { once: true });

    // 自定义鼠标（跟随设置开关实时启停）
    let stopCursor: (() => void) | undefined;
    watch(
      () => store.customCursor,
      (enabled) => {
        stopCursor?.();
        stopCursor = enabled ? cursorInit() : undefined;
      },
      { immediate: true },
    );

    let pressedElement: Element | null = null;
    const releasePress = () => {
      pressedElement?.removeAttribute("data-pressed");
      pressedElement = null;
    };
    document.addEventListener("pointerdown", (event) => {
      if (!event.isPrimary || event.pointerType !== "touch" || !(event.target instanceof Element))
        return;
      releasePress();
      pressedElement = event.target.closest(".cards, .box > button");
      pressedElement?.setAttribute("data-pressed", "");
    });
    const releaseTouchPress = (event: PointerEvent) => {
      if (event.isPrimary && event.pointerType === "touch") releasePress();
    };
    document.addEventListener("pointerup", releaseTouchPress);
    document.addEventListener("pointercancel", releaseTouchPress);

    // 鼠标中键切换壁纸展示
    window.addEventListener("mousedown", (event) => {
      if (event.button !== 1) return;
      if (
        event.target instanceof Element &&
        event.target.closest("a, button, input, select, textarea")
      )
        return;
      event.preventDefault();
      store.backgroundShow = !store.backgroundShow;
      showToast({
        message: store.backgroundShow ? "已开启壁纸展示，按 Esc 或中键退出" : "已退出壁纸展示状态",
        grouping: true,
      });
    });

    // Esc 退出纯壁纸展示模式（捕获阶段优先处理，避免被隐藏面板上的 @keydown.esc.stop 拦截）
    window.addEventListener(
      "keydown",
      (event) => {
        if (event.key !== "Escape" || !store.backgroundShow || store.setOpenState || store.musicListShow)
          return;
        event.stopPropagation();
        store.backgroundShow = false;
        showToast({
          message: "已退出壁纸展示状态",
          grouping: true,
        });
      },
      { capture: true },
    );

    // 清理早期 PWA 版本遗留的 Service Worker 与缓存，避免拦截站点与接口更新
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => Promise.all(registrations.map((reg) => reg.unregister())))
        .catch(() => {});
    }
    if ("caches" in window) {
      caches
        .keys()
        .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
        .catch(() => {});
    }

    // 控制台输出
    const styleTitle1 = "font-size: 20px;font-weight: 600;color: rgb(73, 177, 245);";
    const styleTitle2 = "font-size:12px;color: rgb(73, 177, 245);";
    const styleContent = "color: rgb(30,152,255);";
    const title1 = config.siteName;
    const title2 = `

███╗   ██╗ ██████╗ ██╗   ██╗ █████╗  ██╗███████╗███████╗ ██╗
████╗  ██║██╔═══██╗██║   ██║██╔══██╗███║╚════██║██╔════╝███║
██╔██╗ ██║██║   ██║██║   ██║███████║╚██║    ██╔╝███████╗╚██║
██║╚██╗██║██║   ██║╚██╗ ██╔╝██╔══██║ ██║   ██╔╝ ╚════██║ ██║
██║ ╚████║╚██████╔╝ ╚████╔╝ ██║  ██║ ██║   ██║  ███████║ ██║
╚═╝  ╚═══╝ ╚═════╝   ╚═══╝  ╚═╝  ╚═╝ ╚═╝   ╚═╝  ╚══════╝ ╚═╝
                                                            `;
    const content = `\n\n版本: ${config.version}\n主页: ${config.home}\nGithub: ${config.github}`;
    console.info(`%c${title1} %c${title2} %c${content}`, styleTitle1, styleTitle2, styleContent);
  });
});
