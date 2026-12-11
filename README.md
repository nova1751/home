<div align="center">

# Home

**基于 Nuxt 4 静态预渲染的个人主页，轻量、快速，内建按需加载的无缝音乐播放器。**

[![Build](https://github.com/nova1751/home/actions/workflows/build.yml/badge.svg?branch=main)](https://github.com/nova1751/home/actions/workflows/build.yml)
![Nuxt 4](https://img.shields.io/badge/Nuxt-4-00dc82?logo=nuxt&logoColor=white)
[![MIT License](https://img.shields.io/badge/license-MIT-427d6a)](./LICENSE)

**[在线访问](https://refrain.site)** · [功能特性](#功能特性) · [快速开始](#快速开始) · [配置说明](#配置说明) · [部署](#部署) · [English](./README_EN.md)

</div>

## 功能特性

- **静态预渲染与极速首屏**：使用 Nuxt 4（`nuxt generate`）预渲染静态页面；`<head>` 内联脚本在首帧即写入 32px WebP 模糊占位图并高优先级预加载背景图，构建期自动用 `sharp` 为竖屏设备裁切 3:4 壁纸版本。
- **多图源壁纸与全屏预览**：支持本地 WebP 图库、必应每日一图、随机 4K 风景与随机动漫四种壁纸模式；中键点击空白处或从设置进入纯壁纸预览，支持换图与下载，按 `Esc` 或点击空白退出。
- **按需加载的无缝音乐播放器**：基于 [`@nova1751/aplayer`](https://github.com/nova1751/aplayer)，悬停或聚焦音乐入口时静默预热分包与歌单；支持专辑/歌单流式边下边播与无缝连播、主备接口自动回退、15 分钟歌单本地缓存、空格键快捷控播、底栏歌词与系统 Media Session 控件。
- **实时天气、一言与时光胶囊**：通过同域 `GET /api/weather/local` 获取访客位置天气（前端无需配置 API Key），并集成 Hitokoto 一言、LED 数字时钟以及日/周/月/年时光进度条。
- **轻量架构与可访问性**：无 Pinia 或第三方 UI/图标库依赖，状态管理使用 Nuxt composables，SVG 图标按需拆分内联；完整支持移动端抽屉、键盘导航、焦点管理与自定义鼠标指针开关，并由 Playwright 覆盖桌面与移动端端到端测试。

## 快速开始

环境要求：Node.js `>= 20.19`（推荐 22 LTS）与 `pnpm`（项目声明 `pnpm@10.33.0`）。

```bash
pnpm install
pnpm dev
```

| 命令 | 说明 |
| --- | --- |
| `pnpm dev` | 启动开发服务器（`nuxt dev --host`） |
| `pnpm build` | 预渲染静态站点到 `.output/public`（同时裁切竖屏壁纸） |
| `pnpm preview` | 本地托管并预览 `.output/public` 构建产物 |
| `pnpm typecheck` | 运行 `nuxt typecheck` 类型检查 |
| `pnpm lint` | 运行 ESLint 检查并自动修复（只读检查可执行 `pnpm exec eslint .`） |
| `pnpm format` | 使用 Prettier 格式化 `app/` |
| `pnpm test:e2e` | 运行 Playwright 端到端测试（针对 `.output/public`，需先执行 `pnpm build`） |

> [!TIP]
> 本地运行端到端测试时，若已安装系统 Chrome，可通过 `PLAYWRIGHT_CHANNEL=chrome pnpm test:e2e` 直接复用，无需单独下载 Chromium。

## 配置说明

### 环境变量

站点基础信息与音乐接口在构建时从根目录 `.env` 注入（详见 [`nuxt.config.ts`](./nuxt.config.ts)）：

| 变量 | 说明 |
| --- | --- |
| `VITE_SITE_NAME` / `VITE_SITE_AUTHOR`（兼容 `VITE_SITE_ANTHOR`） | 站点标题与作者名 |
| `VITE_SITE_DES` / `VITE_SITE_KEYWORDS` | `<meta>` 描述与关键词 |
| `VITE_SITE_URL` | 主页域名（用于展示 Logo 域名与页脚链接） |
| `VITE_SITE_LOGO` / `VITE_SITE_MAIN_LOGO` / `VITE_SITE_APPLE_LOGO` | 站点 favicon、主页图标与 Apple Touch 图标路径 |
| `VITE_DESC_HELLO` / `VITE_DESC_TEXT` | 首页欢迎标题与简介文案 |
| `VITE_DESC_HELLO_OTHER` / `VITE_DESC_TEXT_OTHER` | 点击简介卡片后的彩蛋文案 |
| `VITE_SITE_START` / `VITE_SITE_ICP` | 建站日期（`YYYY-MM-DD` 或 `YYYY`）与备案号，留空则隐藏 |
| `VITE_SONG_API` / `VITE_SONG_FALLBACK_API` | 主/备 Meting 兼容 JSON 歌单接口地址（跨域音频需允许 CORS） |
| `VITE_SONG_SERVER` / `VITE_SONG_TYPE` / `VITE_SONG_ID` | 音源平台（如 `netease`）、类型（`playlist` / `album` 等）与 ID；`VITE_SONG_ID` 留空则关闭播放器 |

> 主接口在 5xx 或超时时自动回退至 `VITE_SONG_FALLBACK_API`（4xx 拒绝或限流不触发回退），主接口歌单会在浏览器本地缓存 15 分钟。当 `VITE_SONG_TYPE` 为 `playlist` 或 `album` 时自动启用无缝连播。

### 网站链接与社交链接

- **网站列表**：编辑 [`app/assets/data/siteLinks.json`](./app/assets/data/siteLinks.json)。可用图标定义在 [`app/utils/icons.ts`](./app/utils/icons.ts)，并在 [`app/components/Links.vue`](./app/components/Links.vue) 的 `siteIcon` 中映射（内置 `Blog`、`Cloud`、`CompactDisc`、`Compass`、`Book`、`Fire`、`LaptopCode`）。
- **社交链接**：编辑 [`app/assets/data/socialLinks.json`](./app/assets/data/socialLinks.json)，图标文件放在 `public/images/icon/`。

### 本地壁纸、图标与字体

- **默认壁纸**：放在 `public/images/background{1..N}.webp`，并在 [`app/assets/data/bgThumbs.json`](./app/assets/data/bgThumbs.json) 末尾追加对应的 32px 宽 WebP base64 缩略图。壁纸数量由该数组长度决定，构建时会自动通过 `sharp` 生成竖屏裁切版本。
- **站点图标**：位于 `public/images/icon/`（如 `32.png`、`180.png`、`logo.webp`）。
- **字体**：`public/font/Pacifico-Regular.woff2`（Logo 字符子集）与 `public/font/UnidreamLED-Clock.woff2`（时钟等宽数字子集），替换方式见 [`public/font/README.md`](./public/font/README.md)。正文字体 `HarmonyOS Sans` 在页面 `load` 事件后以低优先级异步加载，不阻塞首屏渲染。

### 天气服务

主页与博客共用同域 `GET /api/weather/local` 接口，由 Cloudflare Worker 统一负责定位、中文地名与实时天气，浏览器不直连上游且无需配置天气或定位 Key：

- **定位**：优先读取 Cloudflare 提供的访客坐标，缺失时按访客 IP 查询 IP.SB，仍失败则回退杭州默认位置；地名查询失败时保留中文国家名。
- **天气与缓存**：依次查询和风天气、Open-Meteo；浏览器与 Worker 的天气缓存均为 10 分钟，地名缓存 6 小时；上游均失败时 Worker 可返回同坐标最多 1 小时内的最近成功结果。
- Worker 源码与部署说明位于博客仓库 `infrastructure/weather/`。

## 部署

### 静态托管（推荐）

执行 `pnpm build` 后，所有静态产物输出至 `.output/public`，可直接部署到 **Cloudflare Workers Static Assets**、**Cloudflare Pages**、**Vercel**、**Netlify** 或任意静态文件服务器：

- **构建命令**：`pnpm build`
- **输出目录**：`.output/public`
- 根目录 [`wrangler.jsonc`](./wrangler.jsonc) 与 [`public/_headers`](./public/_headers) 已配置 Cloudflare Workers Static Assets 静态托管及 HTML、`_nuxt/*` 哈希资源、字体与图片的缓存策略。

### Docker

```bash
docker build -t home .
docker run -p 12445:12445 -d home
```

或使用 Docker Compose：

```bash
docker compose up -d
```

容器使用多阶段构建，最终由 `nginx:alpine` 在 `12445` 端口托管 `.output/public` 并开启 gzip 压缩。

### GitHub Actions

仓库内建 [`.github/workflows/build.yml`](./.github/workflows/build.yml)，在推送到 `main` 或提交 Pull Request 时自动执行 ESLint、TypeScript 类型检查、`pnpm build` 与 Playwright 端到端测试；`main` 推送及手动触发通过后，使用 GitHub Actions 变量 `CLOUDFLARE_ACCOUNT_ID` 和密钥 `CLOUDFLARE_API_TOKEN` 将同一份 `.output/public` 产物部署到 Cloudflare Workers Static Assets。

## 项目结构

```text
├── app/
│   ├── assets/
│   │   ├── data/           网站链接、社交链接、壁纸模糊缩略图
│   │   └── style/          全局与 SCSS 变量样式
│   ├── components/         背景、时钟/天气、一言、链接、音乐播放器、设置弹窗等组件
│   ├── composables/        状态管理（useMainStore）、站点配置与 Toast 提示
│   ├── plugins/            客户端交互（字体延迟加载、中键壁纸预览、自定义指针）
│   └── utils/              API 请求、天气、歌词时钟、内联 SVG 图标
├── public/                 静态资源（图标、本地壁纸、字集、_headers、manifest）
├── scripts/                本地静态预览服务（serve-static.mjs）
├── tests/e2e/              Playwright 端到端测试
├── nuxt.config.ts          Nuxt 4 构建、环境变量注入与竖屏壁纸裁切钩子
└── Dockerfile              多阶段 Docker 静态站点构建镜像
```

## 许可与致谢

- 开源协议：[MIT](./LICENSE)。
- 本项目最初基于已归档的 [imsyy/home](https://github.com/imsyy/home) 重构并独立维护，感谢原作者 [@imsyy](https://github.com/imsyy) 及所有贡献者。
- 核心依赖与外部服务：[Nuxt](https://nuxt.com/)、[Vue](https://vuejs.org/)、[@nova1751/aplayer](https://github.com/nova1751/aplayer)、[sharp](https://sharp.pixelplumbing.com/)、[Hitokoto 一言](https://hitokoto.cn/)、必应每日壁纸（[bing.biturl.top](https://bing.biturl.top/)）、[XXAPI](https://xxapi.cn/) 与 [ZHUQIY](https://rimg.zhuqiy.top/)。
