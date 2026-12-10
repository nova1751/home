import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";

type TestWindow = Window & { __playCalls?: number };

function silentWav(seconds: number) {
  const header = Buffer.from(
    "524946462c00000057415645666d7420100000000100010044ac000088580100020010006461746108000000", "hex",
  );
  const wav = Buffer.alloc(44 + 44100 * seconds * 2);
  header.copy(wav);
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.writeUInt32LE(wav.length - 44, 40);
  return wav;
}
const SILENT_WAV = silentWav(4);

const DEFAULT_PLAYLIST = [
  {
    name: "测试歌曲",
    artist: "测试歌手",
    url: "https://mock.local/a.wav",
    cover: "",
    lrc: "data:text/plain,[00:00.00]测试歌词",
  },
  {
    name: "第二首歌",
    artist: "测试歌手",
    url: "https://mock.local/b.wav",
    cover: "",
    lrc: "data:text/plain,[00:00.00]第二句歌词",
  },
];

async function mockSiteApis(
  page: Page,
  options: {
    playlistDelayMs?: number;
    shouldFailPlaylist?: () => boolean;
    playlistBody?: typeof DEFAULT_PLAYLIST;
    onRequest?: (url: string) => void;
  } = {},
) {
  const pageErrors: string[] = [];
  const hydrationWarnings: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("console", (message) => {
    const text = message.text();
    if (/hydration/i.test(text)) hydrationWarnings.push(text);
  });

  await page.route("**/api/weather/local", (route) => {
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        city: "杭州",
        location: "120.16,30.27",
        now: {
          icon: "100",
          text: "晴",
          temp: "22",
          humidity: "55",
          windDir: "东风",
          windScale: "2",
        },
      }),
    });
  });

  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, async (route) => {
    const url = route.request().url();
    options.onRequest?.(url);

    if (url.includes("hitokoto.cn")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ hitokoto: "测试一言内容", from: "测试作者" }),
      });
    }
    if (url.startsWith("https://mock.local/")) {
      return route.fulfill({ status: 200, contentType: "audio/wav", body: SILENT_WAV });
    }
    if (url.includes("meting") || url.includes("music.refrain.site")) {
      if (options.playlistDelayMs) {
        await new Promise((resolve) => setTimeout(resolve, options.playlistDelayMs));
      }
      if (options.shouldFailPlaylist?.()) {
        return route.fulfill({ status: 404, body: "Not found" });
      }
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(options.playlistBody ?? DEFAULT_PLAYLIST),
      });
    }
    return route.fulfill({ status: 204, body: "" });
  });

  return { pageErrors, hydrationWarnings };
}

test("desktop initial load renders clock, weather, hitokoto and keeps music lazy", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  const { pageErrors, hydrationWarnings } = await mockSiteApis(page);

  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.locator(".time .text")).toHaveText(/\d{2}:\d{2}:\d{2}/);
  await expect(page.locator(".weather")).toContainText("杭州");
  await expect(page.locator(".hitokoto .text")).toContainText("测试一言内容");
  expect(requests.some((url) => /aplayer|Music\.|meting|music\.refrain\.site/i.test(url))).toBe(
    false,
  );
  expect(pageErrors).toEqual([]);
  expect(hydrationWarnings).toEqual([]);
});

test("time capsule, settings dialog, summary Spacebar guard, and localStorage persistence", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  const { pageErrors, hydrationWarnings } = await mockSiteApis(page);

  await page.goto("/", { waitUntil: "networkidle" });
  await page.locator(".description").click();
  await expect(page.locator(".time-capsule")).toBeVisible();
  await expect(page.locator(".time-capsule [role='progressbar']")).toHaveCount(4);

  await page.locator(".box .setting").click();
  await expect(page.locator("dialog.settings-dialog[open]")).toBeVisible();

  const customDetails = page.locator(".setting details", { hasText: "界面外观" });
  const customSummary = customDetails.locator("summary");
  await customSummary.focus();
  await page.keyboard.press("Space");
  await expect(customDetails).toHaveJSProperty("open", true);
  await expect(page.locator("#music-controls")).toHaveCount(0);
  expect(requests.some((url) => /aplayer|Music\.|meting|music\.refrain\.site/i.test(url))).toBe(
    false,
  );

  await page.keyboard.press("Space");
  await expect(customDetails).toHaveJSProperty("open", false);
  await page.keyboard.press("Space");
  await expect(customDetails).toHaveJSProperty("open", true);

  const firstSwitch = page.locator(".setting [role='switch']").first();
  const beforeChecked = await firstSwitch.getAttribute("aria-checked");
  await firstSwitch.click();
  const afterChecked = await firstSwitch.getAttribute("aria-checked");
  expect(afterChecked).not.toBe(beforeChecked);

  const persisted = await page.evaluate(() => JSON.parse(localStorage.getItem("data") || "{}"));
  expect(persisted.footerBlur).toBe(afterChecked === "true");

  // Wallpaper mask and custom cursor toggles take effect immediately
  const maskSwitch = customDetails.getByRole("switch", { name: "壁纸暗角遮罩" });
  await maskSwitch.click();
  await expect(page.locator(".cover .gray.hidden")).toHaveCount(1);
  await maskSwitch.click();
  await expect(page.locator(".cover .gray.hidden")).toHaveCount(0);

  const cursorSwitch = customDetails.getByRole("switch", { name: "自定义鼠标" });
  await expect(page.locator("#cursor")).toHaveCount(1);
  await cursorSwitch.click();
  await expect(page.locator("#cursor")).toHaveCount(0);
  await cursorSwitch.click();
  await expect(page.locator("#cursor")).toHaveCount(1);

  // Default wallpaper and Bing daily wallpaper both support cycling via "换一张壁纸"
  await page.locator(".setting summary", { hasText: "个性壁纸" }).click();
  const bgImg = page.locator(".cover .bg");
  const initialBg = await bgImg.getAttribute("src");
  const refreshWallpaper = page.locator(".setting button", { hasText: "换一张壁纸" });
  await refreshWallpaper.click();
  await expect.poll(() => bgImg.getAttribute("src")).not.toBe(initialBg);

  const bingRequests: string[] = [];
  await page.route("https://bing.biturl.top/**", (route) => {
    bingRequests.push(route.request().url());
    return route.fulfill({
      status: 200,
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="9"></svg>',
    });
  });
  await page.locator(".setting label.radio", { hasText: "每日一图" }).click();
  await expect.poll(() => bingRequests.length).toBe(1);
  expect(bingRequests[0]).toContain("index=0");
  await refreshWallpaper.click();
  await expect.poll(() => bingRequests.length).toBe(2);
  expect(bingRequests[1]).toContain("index=1");

  // Previewing from settings hides the blocking dialog, supports cycling, and restores settings on return
  await page.locator(".setting button", { hasText: "预览壁纸" }).click();
  await expect(page.locator("dialog.settings-dialog")).toBeHidden();
  await expect(page.locator(".cover.show")).toBeVisible();
  await expect(page.locator(".showcase-bar")).toBeVisible();
  await page.locator(".showcase-bar button", { hasText: "换一张" }).click();
  await expect.poll(() => bingRequests.length).toBe(3);
  expect(bingRequests[2]).toContain("index=2");
  await page.locator(".showcase-bar button", { hasText: "返回设置" }).click();
  await expect(page.locator(".cover.show")).toHaveCount(0);
  await expect(page.locator("dialog.settings-dialog[open]")).toBeVisible();

  // Middle-clicking while settings dialog is open also stashes the dialog and restores it on Escape
  await page.mouse.click(20, 20, { button: "middle" });
  await expect(page.locator("dialog.settings-dialog")).toBeHidden();
  await expect(page.locator(".cover.show")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".cover.show")).toHaveCount(0);
  await expect(page.locator("dialog.settings-dialog[open]")).toBeVisible();

  // Close settings, enter wallpaper showcase with middle-click, and exit by clicking blank wallpaper
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog.settings-dialog")).toBeHidden();
  await page.mouse.click(20, 20, { button: "middle" });
  await expect(page.locator(".cover.show")).toBeVisible();
  await page.mouse.click(20, 20);
  await expect(page.locator(".cover.show")).toHaveCount(0);

  // Verify legacy localStorage data migration without persistVersion, and intentional mute preservation
  await page.evaluate(() => {
    localStorage.setItem("data", JSON.stringify({ musicVolume: 0 }));
  });
  await page.reload({ waitUntil: "networkidle" });
  const migrated = await page.evaluate(() => JSON.parse(localStorage.getItem("data") || "{}"));
  expect(migrated.musicVolume).toBe(0.7);
  expect(migrated.persistVersion).toBe(2);

  await page.evaluate(() => {
    localStorage.setItem("data", JSON.stringify({ musicVolume: 0, persistVersion: 2 }));
  });
  await page.reload({ waitUntil: "networkidle" });
  const muted = await page.evaluate(() => JSON.parse(localStorage.getItem("data") || "{}"));
  expect(muted.musicVolume).toBe(0);

  expect(pageErrors).toEqual([]);
  expect(hydrationWarnings).toEqual([]);
});

test("lazy music panel, playlist modal, and post-mount settings Spacebar guard", async ({
  page,
}) => {
  const { pageErrors, hydrationWarnings } = await mockSiteApis(page);

  await page.goto("/", { waitUntil: "networkidle" });
  await page.locator(".hitokoto").hover();
  await page.locator(".hitokoto .open-music").click();
  await expect(page.locator("#music-controls")).toBeVisible();
  await expect(page.locator(".volume-slider")).toBeAttached();

  await page.locator("#music-controls button", { hasText: "音乐列表" }).click();
  const playlist = page.locator(".music-list .aplayer-list");
  await expect(playlist).toBeVisible();
  await expect(playlist.locator("li")).toHaveCount(2);
  await expect(playlist).toContainText("测试歌曲");

  const close = page.getByRole("button", { name: "关闭音乐列表" });
  const icon = close.locator(".i-icon");
  const discColor = await icon.evaluate((el) => getComputedStyle(el).color);
  await expect(icon.locator("path").first()).toHaveCSS("fill", discColor);
  await expect(icon.locator("path").nth(1)).not.toHaveCSS("stroke", discColor);

  // Custom cursor halo must remain painted above the top-layer playlist <dialog>
  await page.mouse.move(120, 120);
  await expect
    .poll(() =>
      page.locator("#cursor").evaluate((el) => {
        const r = el.getBoundingClientRect();
        return Math.abs(r.left - 112) < 2 && Math.abs(r.top - 112) < 2;
      }),
    )
    .toBe(true);
  const cursorPt = await page.locator("#cursor").evaluate(async (el) => {
    const cursor = el as HTMLElement;
    const dialog = document.querySelector<HTMLElement>("dialog.music-list")!;
    dialog.dataset.prevBg = dialog.style.background;
    dialog.dataset.prevFilter = dialog.style.backdropFilter;
    cursor.dataset.prevBg = cursor.style.background;
    cursor.dataset.prevOpacity = cursor.style.opacity;
    cursor.dataset.prevTransition = cursor.style.transition;
    dialog.style.background = "rgb(0, 0, 255)";
    dialog.style.backdropFilter = "none";
    cursor.style.transition = "none";
    cursor.style.background = "rgb(0, 255, 0)";
    cursor.style.opacity = "1";
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const r = cursor.getBoundingClientRect();
    return {
      popoverOpen: cursor.matches(":popover-open"),
      x: Math.round(r.left + r.width / 2),
      y: Math.round(r.top + r.height / 2),
    };
  });
  expect(cursorPt.popoverOpen).toBe(true);
  const cursorPng = await page.screenshot({
    clip: { x: cursorPt.x, y: cursorPt.y, width: 1, height: 1 },
  });
  const { data: cursorPixel } = await sharp(cursorPng)
    .raw()
    .toBuffer({ resolveWithObject: true });
  expect(cursorPixel[1]).toBeGreaterThan(200);
  expect(cursorPixel[2]).toBeLessThan(20);
  await page.locator("#cursor").evaluate((el) => {
    const cursor = el as HTMLElement;
    const dialog = document.querySelector<HTMLElement>("dialog.music-list")!;
    dialog.style.background = dialog.dataset.prevBg ?? "";
    dialog.style.backdropFilter = dialog.dataset.prevFilter ?? "";
    cursor.style.background = cursor.dataset.prevBg ?? "";
    cursor.style.opacity = cursor.dataset.prevOpacity ?? "";
    cursor.style.transition = cursor.dataset.prevTransition ?? "";
  });

  await close.click();
  await expect(page.locator(".music-list")).toBeHidden();

  await page.locator(".description").click();
  await page.locator(".box .setting").click();
  await expect(page.locator("dialog.settings-dialog[open]")).toBeVisible();
  await page.locator(".setting summary", { hasText: "界面外观" }).focus();
  await page.keyboard.press("Space");
  await expect(page.locator("#music-controls button.state")).toHaveAttribute("aria-label", "播放");

  expect(pageErrors).toEqual([]);
  expect(hydrationWarnings).toEqual([]);
});

test("cold-start first Spacebar press loads and starts playback immediately", async ({ page }) => {
  const { pageErrors, hydrationWarnings } = await mockSiteApis(page, { playlistDelayMs: 80 });
  await page.addInitScript(() => {
    const win = window as TestWindow;
    win.__playCalls = 0;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      win.__playCalls = (win.__playCalls ?? 0) + 1;
      start.apply(this, args);
    };
    const postMessage = MessagePort.prototype.postMessage;
    MessagePort.prototype.postMessage = function (message: unknown, ...rest: unknown[]) {
      if (
        message &&
        typeof message === "object" &&
        (message as { type?: string }).type === "play"
      ) {
        win.__playCalls = (win.__playCalls ?? 0) + 1;
      }
      return (postMessage as (...args: unknown[]) => void).call(this, message, ...rest);
    };
  });

  await page.goto("/", { waitUntil: "networkidle" });
  await page.keyboard.press("Space");
  await expect
    .poll(() => page.evaluate(() => (window as TestWindow).__playCalls ?? 0))
    .toBeGreaterThanOrEqual(1);
  await expect(page.locator("#music-controls button.state")).toHaveAttribute("aria-label", "暂停");
  // Clicking the live footer lyric bar opens the playlist modal and returns focus on Escape
  const lrcButton = page.locator("#footer button.lrc-all");
  await lrcButton.click();
  await expect(page.locator("dialog.music-list[open]")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog.music-list")).toBeHidden();
  await expect(lrcButton).toBeFocused();
  await lrcButton.blur();
  await page.keyboard.press("Space");
  await expect(page.locator("#music-controls button.state")).toHaveAttribute("aria-label", "播放");
  expect(pageErrors).toEqual([]);
  expect(hydrationWarnings).toEqual([]);
});

test("album preloads the next track and updates the homepage title and lyrics at the boundary", async ({ page, baseURL }) => {
  const tracks = ["Overture", "Finale"].map((name, index) => ({
    name, artist: "Quartet", album: "Continuous", cover: "",
    url: new URL(`/fixture/${index}.wav`, baseURL).href,
    lrc: new URL(`/fixture/${index}.lrc`, baseURL).href,
  }));
  await mockSiteApis(page, { playlistBody: tracks });
  await page.route((url) => url.href === new URL("/", baseURL).href, async (route) => {
    const response = await route.fetch();
    // Set the Nuxt public runtime option before the lazy player mounts.
    const html = (await response.text()).replace("</body>", '<script>window.__NUXT__.config.public.songType = "album"</script></body>');
    await route.fulfill({ response, body: html });
  });
  const wav = silentWav(2);
  await page.route("**/fixture/*.wav", (route) => route.fulfill({ contentType: "audio/wav", body: wav }));
  await page.route("**/fixture/*.lrc", (route) => route.fulfill({
    contentType: "text/plain", body: "[00:00.00]" + (route.request().url().includes("0.lrc") ? "Opening line" : "Final line"),
  }));
  await page.goto("/", { waitUntil: "networkidle" });
  const nextBuffer = page.waitForRequest(request => request.url() === tracks[1]!.url && request.resourceType() === "fetch");
  await page.keyboard.press("Space");
  await nextBuffer;
  await expect(page.locator("#footer .lrc-text")).toHaveText("Opening line");
  await expect(page.locator("#footer .lrc-text")).toHaveText("Final line");
  await expect(page.locator("#music-controls .name")).toContainText("Finale");
  await expect.poll(() => page.evaluate(() => {
    const track = navigator.mediaSession.metadata;
    return [track?.title, track?.artist, track?.album];
  })).toEqual(["Finale", "Quartet", "Continuous"]);
  await expect(page.locator(".toast-text", { hasText: "Finale - Quartet" })).toBeVisible();
  await page.keyboard.press("Space");
  await expect(page.locator("#music-controls button.state")).toHaveAttribute("aria-label", "播放");
});

test("playlist modal shows error, fallback link, and recovers on retry after 404", async ({
  page,
}) => {
  let shouldFailPlaylist = true;
  const { pageErrors, hydrationWarnings } = await mockSiteApis(page, {
    shouldFailPlaylist: () => shouldFailPlaylist,
    playlistBody: [
      {
        name: "重试成功曲目",
        artist: "测试歌手",
        url: "https://mock.local/a.wav",
        cover: "",
        lrc: "data:text/plain,[00:00.00]歌词",
      },
      {
        name: "重试第二首",
        artist: "测试歌手",
        url: "https://mock.local/b.wav",
        cover: "",
        lrc: "data:text/plain,[00:00.00]歌词2",
      },
    ],
  });

  await page.goto("/", { waitUntil: "networkidle" });
  await page.locator(".hitokoto").hover();
  await page.locator(".hitokoto .open-music").click();
  await page.locator("#music-controls button", { hasText: "音乐列表" }).click();
  await expect(page.locator(".music-list .list-status")).toHaveText("歌单暂不可用");
  const errorToast = page.locator(".toast-pill", { hasText: "播放器加载失败" });
  await expect(errorToast).toBeVisible();
  const pt = await errorToast.evaluate(async (pill) => {
    const el = pill as HTMLElement;
    await Promise.allSettled(el.getAnimations().map((animation) => animation.finished));
    const host = el.closest(".toast-host");
    const dialog = document.querySelector<HTMLElement>("dialog.music-list")!;
    dialog.dataset.prevBg = dialog.style.background;
    dialog.dataset.prevFilter = dialog.style.backdropFilter;
    el.dataset.prevBg = el.style.background;
    el.dataset.prevColor = el.style.color;
    el.dataset.prevFilter = el.style.backdropFilter;
    el.dataset.prevTransition = el.style.transition;
    el.dataset.prevOpacity = el.style.opacity;
    el.dataset.prevTransform = el.style.transform;
    dialog.style.background = "rgb(0, 0, 255)";
    dialog.style.backdropFilter = "none";
    el.style.transition = "none";
    el.style.transform = "none";
    el.style.opacity = "1";
    el.style.background = "rgb(255, 0, 0)";
    el.style.color = "rgb(255, 0, 0)";
    el.style.backdropFilter = "none";
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const rect = el.getBoundingClientRect();
    return {
      popoverOpen: Boolean(host?.matches(":popover-open")),
      x: Math.round(rect.left + rect.width / 2),
      y: Math.round(rect.top + 4),
    };
  });
  expect(pt.popoverOpen).toBe(true);
  const pixelPng = await page.screenshot({ clip: { x: pt.x, y: pt.y, width: 1, height: 1 } });
  const { data: pixel } = await sharp(pixelPng).raw().toBuffer({ resolveWithObject: true });
  expect(pixel[0]).toBeGreaterThan(200);
  expect(pixel[2]).toBeLessThan(20);
  await errorToast.evaluate((pill) => {
    const dialog = document.querySelector<HTMLElement>("dialog.music-list")!;
    const el = pill as HTMLElement;
    dialog.style.background = dialog.dataset.prevBg ?? "";
    dialog.style.backdropFilter = dialog.dataset.prevFilter ?? "";
    el.style.background = el.dataset.prevBg ?? "";
    el.style.color = el.dataset.prevColor ?? "";
    el.style.backdropFilter = el.dataset.prevFilter ?? "";
    el.style.transition = el.dataset.prevTransition ?? "";
    el.style.opacity = el.dataset.prevOpacity ?? "";
    el.style.transform = el.dataset.prevTransform ?? "";
  });
  await expect(page.locator(".music-list .list-actions a")).toHaveAttribute(
    "href",
    "https://blog.refrain.site/music",
  );

  shouldFailPlaylist = false;
  await page.locator(".music-list .list-actions button", { hasText: "重试" }).click();
  await expect(page.locator(".music-list .aplayer-list")).toContainText("重试成功曲目");
  await expect(page.locator(".music-list .list-state")).toHaveCount(0);

  expect(pageErrors).toEqual([]);
  expect(hydrationWarnings).toEqual([]);
});

test("mobile menu drawer and widget toggle work @mobile", async ({ page, isMobile }) => {
  test.skip(!isMobile);
  const { pageErrors, hydrationWarnings } = await mockSiteApis(page);

  await page.goto("/", { waitUntil: "networkidle" });
  await page.locator("button.menu").click();
  await expect(page.locator("#site-panel")).toBeVisible();
  await page.locator(".widget-toggle").click();
  await expect(page.locator(".hitokoto")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(pageErrors).toEqual([]);
  expect(hydrationWarnings).toEqual([]);
});

test("playlist fits a landscape phone and returns keyboard focus to its opener", async ({ page, baseURL }) => {
  const currentLine = "A long line of lyrics ".repeat(15).trim();
  const lrc = new URL("/fixture/long-line.lrc", baseURL).href;
  await mockSiteApis(page, {
    playlistBody: Array.from({ length: 20 }, (_, index) => ({
      ...DEFAULT_PLAYLIST[index % 2],
      name: index === 1 ? "A long track title ".repeat(12).trim() : `Track ${index + 1}`,
      lrc,
    })),
  });
  await page.route(lrc, (route) => route.fulfill({
    contentType: "text/plain", body: `[00:00]${currentLine}\n[03:00]playing gypsy`,
  }));
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto("/", { waitUntil: "networkidle" });
  await page.locator(".widget-toggle").click();
  await page.locator(".hitokoto .open-music").click();
  const opener = page.locator("#music-controls button", { hasText: "音乐列表" });
  await opener.click();
  const dialog = page.getByRole("dialog", { name: "音乐列表" });
  const close = dialog.getByRole("button", { name: "关闭音乐列表" });
  await expect(close).toBeFocused();
  await expect(close).toBeInViewport({ ratio: 1 });
  await expect(dialog.locator(".aplayer-info")).toHaveCSS("height", "90px");
  const rows = dialog.locator(".aplayer-list li");
  await expect(rows.first()).toBeInViewport({ ratio: 1 });
  await expect(rows.first()).toHaveCSS("height", "33px");
  const longTitle = rows.nth(1).getByRole("button");
  await expect(longTitle).toBeInViewport({ ratio: 1 });
  expect(await longTitle.evaluate((button) => {
    const artist = button.closest("li")!.querySelector(".aplayer-list-author")!;
    return button.clientWidth > 0 && button.scrollWidth > button.clientWidth &&
      button.getBoundingClientRect().right <= artist.getBoundingClientRect().left + 1;
  })).toBe(true);
  const lyrics = dialog.locator(".aplayer-lrc");
  await expect(lyrics.locator(".aplayer-lrc-current")).toHaveText(currentLine);
  await expect(lyrics.locator("p").nth(1)).toHaveText("playing gypsy");
  const nextRowFits = await lyrics.evaluate((viewport) => {
    const next = viewport.querySelector(".aplayer-lrc-current + p")!;
    return next.getBoundingClientRect().bottom <= viewport.getBoundingClientRect().bottom + 0.5;
  });
  expect(nextRowFits).toBe(true);
  await page.keyboard.press("Tab");
  await expect(dialog.locator(":focus")).toHaveCount(1);
  await page.keyboard.press("Shift+Tab");
  await expect(close).toBeFocused();
  await opener.evaluate((link) => link.focus());
  await expect(close).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
  await opener.click();
  await close.click();
  await expect(dialog).toBeHidden();
});

test("default wallpaper matches the viewport without downloading both sizes", async ({ page }) => {
  await mockSiteApis(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const requests: string[] = [];
  page.on("request", (req) => {
    const path = new URL(req.url()).pathname;
    if (/background\d+\.webp$/.test(path)) requests.push(path);
  });
  await page.goto("/", { waitUntil: "networkidle" });
  const image = page.locator(".cover .bg");
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => new URL(img.currentSrc).pathname)).toMatch(/^\/images\/portrait\//);
  const portrait = requests[0]!;
  expect([...new Set(requests)]).toEqual([portrait]);
  await page.setViewportSize({ width: 844, height: 390 });
  const full = portrait.replace("/portrait/", "/");
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => new URL(img.currentSrc).pathname)).toBe(full);
});

test("all five social icons decode cleanly, manifest loads, and sw.js retires legacy caches", async ({
  page,
}) => {
  await mockSiteApis(page);
  await page.goto("/", { waitUntil: "networkidle" });
  const icons = page.locator(".social img");
  const decoded = () =>
    icons.evaluateAll((items) => items.filter((img) => (img as HTMLImageElement).naturalWidth > 0).length);
  await expect.poll(decoded).toBe(5);

  // Fresh visits must not register a Service Worker
  const registrations = await page.evaluate(async () =>
    (await navigator.serviceWorker.getRegistrations()).length,
  );
  expect(registrations).toBe(0);

  // Manifest remains linked and valid
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/manifest.webmanifest");
  const manifestRes = await page.request.get("/manifest.webmanifest");
  expect(manifestRes.ok()).toBe(true);
  const manifest = await manifestRes.json();
  expect(manifest.start_url).toBe("/");

  // Installing the retirement /sw.js must clear legacy caches and unregister itself
  await page.evaluate(async () => {
    const cache = await caches.open("workbox-precache-legacy");
    await cache.put("/legacy", new Response("stale"));
    await navigator.serviceWorker.register("/sw.js");
  });
  await expect
    .poll(() =>
      page.evaluate(async () => ({
        caches: (await caches.keys()).length,
        regs: (await navigator.serviceWorker.getRegistrations()).length,
      })),
    )
    .toEqual({ caches: 0, regs: 0 });
});

test("hovering hitokoto warms up music and caches the playlist for 15 minutes", async ({ page }) => {
  let playlistRequests = 0;
  const { pageErrors, hydrationWarnings } = await mockSiteApis(page, {
    onRequest: (url) => {
      if (url.includes("meting") || url.includes("music.refrain.site")) playlistRequests += 1;
    },
  });

  await page.goto("/", { waitUntil: "networkidle" });
  expect(playlistRequests).toBe(0);

  // Hovering the Hitokoto card warms up the playlist without mounting controls
  await page.locator(".hitokoto").hover();
  await expect.poll(() => playlistRequests).toBe(1);
  await expect(page.locator("#music-controls")).toHaveCount(0);

  // Clicking open reuses the warmed 15-minute cache without another network request
  await page.locator(".hitokoto .open-music").click();
  await expect(page.locator("#music-controls")).toBeVisible();
  expect(playlistRequests).toBe(1);

  // Reloading within the 15-minute TTL reuses localStorage cache (0 extra API calls)
  await page.reload({ waitUntil: "networkidle" });
  await page.locator(".hitokoto").hover();
  await page.locator(".hitokoto .open-music").click();
  await expect(page.locator("#music-controls")).toBeVisible();
  expect(playlistRequests).toBe(1);

  // An expired cache entry refetches cleanly on the next visit
  await page.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith("music-list:v1:")) {
        const entry = JSON.parse(localStorage.getItem(key) || "{}");
        localStorage.setItem(key, JSON.stringify({ ...entry, exp: Date.now() - 1000 }));
      }
    }
  });
  await page.reload({ waitUntil: "networkidle" });
  await page.locator(".hitokoto").hover();
  await expect.poll(() => playlistRequests).toBe(2);

  expect(pageErrors).toEqual([]);
  expect(hydrationWarnings).toEqual([]);
});
