// EarBuddy 界面设计稿的脚本：五档模拟数据、三个页面、换页和切换时的动效。说明见 ui-sketch.html。
(() => {
  "use strict";

  // ============ 数据 ============
  const REPO = "https://github.com/devyujie/earbuddy";
  const VERSION = "1.1.0";
  // 五档模拟数据。真应用里这些都来自 Windows 记下的设备属性。parts 是一块块电量，充电盒的只有设备上报了才有。
  // 地址和设备节点都是编的占位值，不是哪一台真机。
  const NODE = "BTHENUM\\DEV_AABBCCDDEEFF\\7&1A2B3C4D&0&BLUETOOTHDEVICE_AABBCCDDEEFF";
  const AIRPLUS = { name: "AirPlus Pro", address: "AA:BB:CC:DD:EE:FF", kept: "免提通话记录里", told: "它的声音设备正在使用", node: NODE };
  const SONY = { name: "Sony WF-1000XM5", address: "10:2B:C9:3E:7A:51", kept: "设备自己的节点里", told: "Windows 说它作为整体已连接", node: "BTHLEDEVICE\\DEV_102BC93E7A51\\7&1A2B3C4D&0" };
  const SAMPLES = {
    normal: { ...AIRPLUS, parts: [["左耳", 62], ["右耳", 58], ["充电盒", 74]] },
    low: { ...AIRPLUS, parts: [["左耳", 62], ["右耳", 15], ["充电盒", 100]] },
    nocase: { ...SONY, parts: [["左耳", 70], ["右耳", 68]] },
    silent: { ...AIRPLUS, parts: [] },
    empty: null,
  };
  const OTHER = { name: "iKF-R1", address: "11:22:33:44:55:66", last: "12月3日 21:14" };
  const DEFAULTS = { tray: "percent", source: "lowest", lang: "system", device: "auto", interval: 5, threshold: 20, notify: true, login: true, openAtStart: true, audioOnly: true, close: "hide" };
  const SET = { ...DEFAULTS };
  const SOURCE_NAME = { lowest: "最低的", left: "左耳", right: "右耳", case: "充电盒", average: "平均" };
  const SEG_LABEL = { tray: "托盘图标样式", source: "显示哪块电量", interval: "刷新间隔", threshold: "低电量提醒线", theme: "外观", lang: "界面语言" };
  const NAV = [["home", "首页", "home"], ["devices", "设备", "devices"], ["settings", "设置", "settings"]];
  const SPRING = "cubic-bezier(0.34, 1.28, 0.64, 1)";
  const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)";
  const state = { p: "home", s: "normal", glass: true, motion: true, theme: "system", licences: false };

  const device = () => SAMPLES[state.s];
  const systemDark = () => matchMedia("(prefers-color-scheme: dark)").matches;
  const mode = () => (state.theme === "system" ? (systemDark() ? "dark" : "light") : state.theme);
  const isLow = (level) => level !== null && SET.threshold > 0 && level <= SET.threshold;

  /** 两条线：到了“坏”线是红色，再往上十个百分点是“偏低”的黄色区间。提醒线关着时按 15 和 30 算，只上色不提醒。 */
  function lines() {
    return SET.threshold > 0 ? { bad: SET.threshold, warn: SET.threshold + 10 } : { bad: 15, warn: 30 };
  }
  /** 一块电量的状态：ok（绿）、warn（黄）、bad（红）、none（还没有读数）。 */
  function stateOf(level) {
    if (level === null || level === undefined) return "none";
    const line = lines();
    return level <= line.bad ? "bad" : level <= line.warn ? "warn" : "ok";
  }
  /** 托盘图标此刻显示的电量，跟“显示哪块电量”的设置走。“最低的”是全部上报的里最低的一块，“平均”只算两只耳机。 */
  function trayLevel() {
    const d = device();
    if (!d || !d.parts.length) return null;
    const byName = Object.fromEntries(d.parts);
    if (SET.source === "left") return byName["左耳"];
    if (SET.source === "right") return byName["右耳"];
    if (SET.source === "case") return byName["充电盒"];
    if (SET.source === "average") {
      const buds = d.parts.filter(([name]) => name !== "充电盒");
      return Math.round(buds.reduce((sum, [, level]) => sum + level, 0) / buds.length);
    }
    return Math.min(...d.parts.map(([, level]) => level));
  }
  /** 托盘图标此刻的状态：有读数、连着但没有读数、没有连接。 */
  function trayKind() {
    const d = device();
    return !d ? "away" : d.parts.length ? "level" : "unknown";
  }
  /** 这台耳机的连接状态，和它用的那种颜色。`short` 取短词，给窄的地方用（设备表格的状态一栏）。 */
  function link(short) {
    const d = device();
    if (!d) return { tone: "none", text: "没有连接的耳机" };
    if (!d.parts.length) return { tone: "warn", text: "已连接，等待电量" };
    const tones = d.parts.map(([, level]) => stateOf(level));
    const tone = tones.includes("bad") ? "bad" : tones.includes("warn") ? "warn" : "ok";
    const word = tone === "bad" ? (short ? "低于提醒线" : "已连接，电量低于提醒线") : tone === "warn" ? (short ? "偏低" : "已连接，电量偏低") : "已连接";
    return { tone, text: word };
  }
  /** 状态的写法：一枚圆点加一句文字。 */
  const status = (piece) => `<span class="status s-${piece.tone}"><i class="dot"></i>${piece.text}</span>`;
  const plug = (connected) => ({ tone: connected ? "ok" : "none", text: connected ? "已连接" : "未连接" });

  // ============ 托盘图标（16 × 16 的矢量图） ============
  // 没有读数可记时画的是耳机，就是首页圆环里的那一只（airpods pro 的左耳，`MARKS["左耳"]`，镂空也在）。
  // 墨迹的范围照原图量的：把耳机尽量放大、居中摆进一个格子，返回包着它的 <g> 的 transform。
  const INK = { minX: 3.041, minY: 10.59, maxX: 47.406, maxY: 70.03 };
  function earbudPlace(box) {
    const wide = INK.maxX - INK.minX;
    const tall = INK.maxY - INK.minY;
    const scale = Math.min(box.w / wide, box.h / tall);
    const x = box.x + (box.w - wide * scale) / 2 - INK.minX * scale;
    const y = box.y + (box.h - tall * scale) / 2 - INK.minY * scale;
    return `translate(${x.toFixed(3)} ${y.toFixed(3)}) scale(${scale.toFixed(5)})`;
  }
  const WHOLE = { x: 0, y: 0, w: 16, h: 16 };
  const BESIDE = { x: 0.2, y: 1.6, w: 10.6, h: 12.8 };
  /** 托盘里的耳机：占满整格；`ring` 时缩到左下，给右上角的小圈让位；`faint` 画得淡一些。 */
  function trayEarbud(ring, faint) {
    const paths = MARKS["左耳"].paths.map((d) => `<path fill="currentColor" fill-rule="evenodd"${faint ? ' fill-opacity="0.45"' : ""} d="${d}"/>`).join("");
    return `<g transform="${earbudPlace(ring ? BESIDE : WHOLE)}">${paths}</g>`;
  }
  function trayIcon(name, level, kind = "level", size = 16) {
    const red = kind === "level" && isLow(level) ? " red" : "";
    const shape = `style="width:${size}px;height:${size}px" aria-hidden="true"`;
    let body = "";
    if (kind === "away") body = trayEarbud(false, true);
    else if (kind === "unknown") body = `${trayEarbud(true, false)}<circle cx="13.3" cy="3.6" r="1.9" fill="none" stroke="currentColor" stroke-width="1.2"/>`;
    else if (name === "percent") return `<span class="tray-icon num${red}" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.72)}px" aria-hidden="true">${level}</span>`;
    else if (name === "bar") {
      const width = level > 0 ? Math.max(1.1, (8.3 * level) / 100).toFixed(2) : 0;
      body = '<rect x="1" y="4.6" width="12.1" height="6.8" rx="2" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M14.7 6.6v2.8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>' + (width ? `<rect x="2.9" y="6.5" width="${width}" height="3" rx="1" fill="currentColor"/>` : "");
    } else {
      const lit = level > 0 ? Math.min(4, Math.ceil(level / 25)) : 0;
      body = [5, 8, 11, 14].map((h, at) => `<rect x="${(1.6 + at * 3.4).toFixed(1)}" y="${14.5 - h}" width="2.4" height="${h}" rx="1.2" fill="currentColor" fill-opacity="${at < lit ? 1 : 0.26}"/>`).join("");
    }
    return `<span class="tray-icon${red}" ${shape}><svg viewBox="0 0 16 16">${body}</svg></span>`;
  }

  // 16 像素的线性图标。
  // Lucide 的图标（lucide.dev，ISC），24 × 24 的画布，线宽 2，圆头圆角。
  const ICON = {
    home: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    devices: '<path d="m7 7 10 10-5 5V2l5 5L7 17"/>',
    settings: '<path d="M20 7h-9"/><path d="M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/>',
    refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    chevron: '<path d="m6 9 6 6 6-6"/>',
    close: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  };
  const icon = (name, size = 16) => `<svg class="i" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[name]}</svg>`;
  /** 一段文字的格子：选中时换成中等字重，宽度不变。 */
  const lab = (text) => `<span class="lab"><span class="show">${text}</span><span class="b" aria-hidden="true">${text}</span></span>`;
  /** 各档电量的样子，排成一列：偏高、偏低、提醒线、连着没读数、没连接。 */
  function samples() {
    const cols = [{ label: "80%", level: 80, kind: "level" }, { label: "30%", level: 30, kind: "level" }];
    if (SET.threshold > 0) cols.push({ label: `${SET.threshold}% 变红`, level: SET.threshold, kind: "level" });
    return [...cols, { label: "连着，没读数", level: null, kind: "unknown" }, { label: "未连接", level: null, kind: "away" }];
  }

  // ============ 外框 ============
  /** 一枚透镜的层：药丸、磨砂、着色、边缘的光、一道斜的高光。它排在文字的下面：磨的是它背后的画面，文字盖在玻璃上，是清楚的。 */
  const LENS = () => `<span class="lens" aria-hidden="true"><span class="pill"></span><span class="frost"></span><span class="tint"></span><span class="edge"></span><span class="spec"></span></span>`;
  function shell(content) {
    const d = device();
    const nav = NAV.map(([id, label, ico]) => `<button type="button" class="opt navitem${state.p === id ? " sel" : ""}" data-nav="${id}"${state.p === id ? ' aria-current="page"' : ""}><span class="bend">${icon(ico)}${lab(label)}</span></button>`).join("");
    let detail;
    if (!d) detail = '<p class="empty">在 Windows 里配对耳机后，它会出现在这里。</p>';
    else if (!d.parts.length) detail = '<p class="sum">还没有读到电量。把耳机放回充电盒再取出，通常会读到。</p>';
    else detail = `<p class="sum">${d.parts.map(([name, level]) => `${name} ${level}%`).join(" · ")}</p>`;
    return `<header class="titlebar">
        <span class="mark">${MARK}</span><span class="brand">EarBuddy</span>
        <div class="captions" aria-hidden="true"><span><svg viewBox="0 0 10 10"><path d="M0 5.5h10" stroke="currentColor"/></svg></span><span><svg viewBox="0 0 10 10"><rect x="0.5" y="0.5" width="9" height="9" fill="none" stroke="currentColor"/></svg></span><span class="close"><svg viewBox="0 0 10 10"><path d="M0.5 0.5l9 9M9.5 0.5l-9 9" stroke="currentColor"/></svg></span></div>
      </header>
      <div class="body">
        <aside class="sidebar">
          <nav class="nav" aria-label="页面" data-lens="nav">${LENS()}${nav}</nav>
          <div class="device">
            <div class="top">${status(link())}<button type="button" class="btn icon" data-act="refresh" aria-label="立即读取" title="立即读取">${icon("refresh", 15)}</button></div>
            ${d ? `<p class="name">${d.name}</p>${detail}` : detail}
          </div>
        </aside>
        <section class="page" id="page" aria-label="内容"><div class="content" id="content">${content}</div></section>
      </div>${state.licences ? licences() : ""}`;
  }

  // ============ 开源许可（设置页最后一行的链接弹出的窗口） ============
  // 应用里带着的三方的作品：各自的名字、一句话、许可和链接。
  const LICENCES = [
    ["EarBuddy", "本项目的代码", "MIT", `${REPO}/blob/main/LICENSE`],
    ["Lucide", "界面图标", "ISC", "https://github.com/lucide-icons/lucide/blob/main/LICENSE"],
    ["“airpods pro”", "Jerry Cannary · Noun Project", "CC BY 3.0", "https://thenounproject.com/icon/airpods-pro-6389827"],
    ["“pods pro case”", "Abbidzart · Noun Project", "CC BY 3.0", "https://thenounproject.com/icon/pods-pro-case-7167894"],
  ];
  function licences() {
    return `<div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="licences-title">
        <div class="modal-head"><h2 id="licences-title">开源许可</h2><button type="button" class="btn icon" data-act="licences-close" aria-label="关闭">${icon("close", 15)}</button></div>
        <div class="lic-rows">${LICENCES.map(([name, note, licence, href]) => `<div class="lic-row"><div class="lic-text"><b>${name}</b><span>${note}</span></div><a href="${href}" target="_blank" rel="noopener noreferrer">${licence} ↗</a></div>`).join("")}</div>
      </div>
      <div class="modal-backdrop" data-act="licences-close"></div>`;
  }

  // 圆环里的图形是 Noun Project 的两个图标（CC BY 3.0，署名见设置页的最后一行）：airpods pro（Jerry Cannary）
  // 和 pods pro case（Abbidzart）。耳机图标里左上是左耳、右下是右耳，各取一只；路径改成绝对坐标，保留两位小数。
  const MARKS = {
    "左耳": {
      view: "-4.5 10.59 59.44 59.44",
      paths: [
      "M35.65 70.03L38.58 70.03C41.75 70.03 44.32 67.24 44.32 64.87L44.32 51.17C44.32 47.26 44.6 43.36 45.12 39.47C43.63 41.21 41.88 42.81 39.86 44.19C36.8 46.29 33.35 47.72 29.85 48.4C29.88 49.32 29.9 50.24 29.9 51.16L29.9 64.86C29.9 67.22 32.47 70.02 35.64 70.02Z",
      "M47.26 22.87C47.12 21.79 46.87 20.73 46.49 19.72C46.3 19.21 46.08 18.71 45.83 18.23C45.58 17.74 45.29 17.27 44.98 16.81C44.64 16.32 44.28 15.87 43.89 15.43C43.76 15.29 43.62 15.16 43.49 15.03C43.22 14.75 42.94 14.48 42.65 14.23C42.48 14.08 42.3 13.95 42.12 13.81C41.84 13.6 41.56 13.38 41.27 13.19C41.07 13.06 40.87 12.94 40.66 12.82C40.37 12.65 40.07 12.48 39.77 12.33C39.55 12.22 39.33 12.12 39.11 12.02C38.8 11.88 38.48 11.76 38.16 11.64C37.93 11.56 37.7 11.47 37.46 11.4C37.12 11.3 36.78 11.21 36.44 11.12C36.2 11.06 35.97 11 35.73 10.95C35.36 10.88 34.99 10.82 34.61 10.77C34.38 10.74 34.16 10.7 33.93 10.68C33.49 10.64 33.05 10.62 32.6 10.61C32.42 10.61 32.25 10.59 32.07 10.59C31.92 10.59 31.76 10.6 31.6 10.61C31.2 10.62 30.79 10.64 30.39 10.67C30.18 10.69 29.97 10.72 29.76 10.75C29.4 10.79 29.05 10.84 28.69 10.9C28.46 10.94 28.23 10.99 28 11.04C27.66 11.11 27.31 11.19 26.97 11.28C26.73 11.34 26.5 11.41 26.27 11.47C25.93 11.57 25.59 11.68 25.25 11.8C25.02 11.88 24.79 11.96 24.56 12.05C24.21 12.18 23.87 12.33 23.52 12.48C23.3 12.58 23.08 12.67 22.87 12.77C22.5 12.95 22.12 13.15 21.75 13.35C21.57 13.45 21.39 13.54 21.21 13.64C20.66 13.96 20.12 14.29 19.59 14.66C17.91 15.82 16.43 17.14 15.17 18.58C15.15 18.61 15.13 18.64 15.1 18.67C15.35 18.66 15.61 18.64 15.86 18.64L15.86 18.64C21.33 18.64 26.56 21.68 30.21 26.99C32.84 30.81 34.02 34.86 33.86 38.64C33.78 40.53 33.34 42.36 32.58 44.06C32.7 44.02 32.82 43.98 32.93 43.93C33.28 43.8 33.62 43.65 33.97 43.5C34.19 43.4 34.41 43.31 34.62 43.21C35 43.03 35.37 42.83 35.74 42.63C35.92 42.53 36.1 42.44 36.28 42.34C36.83 42.02 37.37 41.69 37.9 41.32C39.09 40.5 40.17 39.6 41.15 38.64C45.72 34.14 47.96 28.23 47.29 22.9ZM39.55 22.32L36.76 24.51C35.79 25.27 34.38 25.1 33.62 24.13C32.86 23.16 33.03 21.75 34 20.99L36.79 18.8C37.76 18.04 39.17 18.21 39.93 19.18C40.69 20.15 40.52 21.56 39.55 22.32Z",
      "M3.63 40.12C3.73 40.45 3.85 40.78 3.98 41.11C4.17 41.6 4.39 42.08 4.64 42.55C4.89 43.02 5.17 43.49 5.48 43.94C5.48 43.94 5.48 43.94 5.48 43.94C5.79 44.4 6.13 44.82 6.49 45.23C6.6 45.36 6.72 45.48 6.84 45.6C7.09 45.87 7.36 46.13 7.63 46.38C7.77 46.51 7.91 46.63 8.06 46.75C8.34 46.98 8.62 47.2 8.91 47.41C9.05 47.51 9.19 47.62 9.33 47.71C9.71 47.96 10.1 48.19 10.5 48.4C10.56 48.43 10.61 48.47 10.67 48.5C11.13 48.74 11.6 48.94 12.08 49.12C12.22 49.17 12.37 49.22 12.52 49.27C12.86 49.39 13.21 49.5 13.56 49.59C13.74 49.64 13.91 49.68 14.09 49.72C14.43 49.79 14.77 49.85 15.12 49.9C15.29 49.92 15.46 49.95 15.63 49.97C16.04 50.01 16.46 50.04 16.87 50.04C16.97 50.04 17.08 50.05 17.18 50.05C17.26 50.05 17.33 50.05 17.41 50.05C17.74 50.05 18.08 50.02 18.41 49.99C18.54 49.98 18.67 49.96 18.8 49.95C19.1 49.91 19.4 49.87 19.7 49.81C19.82 49.79 19.93 49.77 20.05 49.74C20.45 49.65 20.86 49.55 21.25 49.43C21.3 49.41 21.35 49.4 21.4 49.38C21.75 49.27 22.1 49.14 22.44 49C22.56 48.95 22.68 48.9 22.8 48.84C22.87 48.81 22.93 48.77 23 48.74C23.21 48.64 23.43 48.54 23.64 48.43C23.75 48.37 23.87 48.31 23.98 48.25C24.36 48.04 24.73 47.82 25.09 47.57C26.12 46.86 26.98 46.06 27.7 45.19C27.82 45.05 27.95 44.91 28.06 44.76C28.58 44.07 29 43.34 29.34 42.59C29.38 42.5 29.41 42.4 29.45 42.31C29.57 42.02 29.69 41.73 29.78 41.44C30.07 40.53 30.22 39.58 30.28 38.62C30.3 38.34 30.32 38.06 30.31 37.78C30.31 37.36 30.28 36.94 30.23 36.51C30.18 36.09 30.12 35.66 30.03 35.24C29.86 34.39 29.61 33.54 29.28 32.69C28.79 31.42 28.12 30.17 27.29 28.96C27.04 28.6 26.79 28.26 26.52 27.93C26.46 27.85 26.39 27.77 26.33 27.69C26.06 27.36 25.79 27.05 25.51 26.75C25.5 26.74 25.49 26.73 25.47 26.71C25.2 26.42 24.92 26.15 24.63 25.88C24.56 25.81 24.49 25.75 24.42 25.69C24.12 25.42 23.82 25.16 23.5 24.92C23.48 24.9 23.45 24.89 23.43 24.87C23.14 24.65 22.83 24.44 22.53 24.24C22.46 24.19 22.38 24.14 22.3 24.1C21.97 23.9 21.64 23.7 21.31 23.53C21.28 23.51 21.24 23.5 21.21 23.48C20.9 23.32 20.59 23.18 20.27 23.05C20.19 23.02 20.11 22.98 20.03 22.95C19.68 22.82 19.34 22.7 18.99 22.59C18.94 22.58 18.9 22.57 18.85 22.55C18.53 22.46 18.22 22.39 17.9 22.33C17.82 22.31 17.73 22.3 17.65 22.28C17.29 22.22 16.94 22.18 16.57 22.15C16.51 22.15 16.45 22.15 16.4 22.15C16.21 22.15 16.02 22.13 15.84 22.13C15.71 22.13 15.59 22.14 15.46 22.14C15.37 22.14 15.28 22.14 15.19 22.15C14.83 22.17 14.46 22.21 14.1 22.27C14.04 22.27 13.99 22.29 13.93 22.3C13.61 22.36 13.3 22.43 12.98 22.51C12.88 22.54 12.79 22.56 12.69 22.59C12.56 22.63 12.43 22.67 12.3 22.71C12.3 22.71 12.3 22.72 12.3 22.73C12.07 22.81 11.84 22.88 11.61 22.97C11.57 22.98 11.54 23 11.5 23.02C11.17 23.16 10.84 23.32 10.51 23.49C10.42 23.54 10.32 23.59 10.23 23.64C9.87 23.84 9.51 24.06 9.15 24.3C8.49 24.75 7.89 25.26 7.34 25.8C6.2 26.9 5.27 28.15 4.58 29.51C4.17 30.32 3.83 31.17 3.59 32.04C2.84 34.65 2.85 37.45 3.67 40.1ZM9 33.44C9.37 33.19 9.76 32.99 10.17 32.84C11.26 32.44 12.46 32.39 13.68 32.73C15.25 33.16 16.65 34.18 17.63 35.6C19.42 38.21 19.3 41.5 17.53 43.54C17.53 43.54 17.53 43.54 17.53 43.54C17.24 43.87 16.92 44.17 16.55 44.42C16.25 44.63 15.9 44.73 15.56 44.73C15 44.73 14.45 44.46 14.11 43.97C13.56 43.17 13.76 42.08 14.56 41.53C14.56 41.53 14.56 41.53 14.57 41.52C14.57 41.52 14.57 41.52 14.58 41.51C15.62 40.77 15.69 38.98 14.73 37.59C14.23 36.86 13.51 36.32 12.75 36.11C12.37 36.01 11.64 35.9 11 36.33C11 36.33 10.99 36.33 10.98 36.33C10.18 36.88 9.09 36.68 8.54 35.88C7.99 35.08 8.19 33.99 8.99 33.44Z",
      ],
    },
    "右耳": {
      view: "44.79 27.75 59.47 59.47",
      paths: [
      "M61.11 87.21L64.04 87.21C67.21 87.21 69.78 84.42 69.78 82.05L69.78 68.35C69.78 67.43 69.8 66.51 69.83 65.59C66.33 64.91 62.89 63.48 59.82 61.38C57.81 60 56.05 58.4 54.56 56.66C55.09 60.55 55.36 64.45 55.36 68.36L55.36 82.06C55.36 84.42 57.93 87.22 61.1 87.22Z",
      "M83.85 35.8C84.1 35.8 84.36 35.82 84.61 35.83C84.59 35.8 84.57 35.77 84.54 35.74C83.28 34.3 81.8 32.98 80.12 31.82C79.59 31.46 79.05 31.12 78.5 30.8C78.32 30.7 78.14 30.61 77.96 30.51C77.59 30.31 77.22 30.11 76.84 29.93C76.62 29.83 76.41 29.74 76.19 29.64C75.84 29.49 75.5 29.34 75.15 29.21C74.92 29.12 74.69 29.04 74.46 28.96C74.12 28.84 73.78 28.73 73.44 28.63C73.21 28.56 72.97 28.5 72.74 28.44C72.4 28.35 72.05 28.27 71.71 28.2C71.48 28.15 71.25 28.1 71.02 28.06C70.66 28 70.31 27.95 69.95 27.91C69.74 27.88 69.53 27.85 69.32 27.83C68.91 27.79 68.51 27.78 68.11 27.77C67.95 27.77 67.8 27.75 67.64 27.75C67.46 27.75 67.29 27.77 67.11 27.77C66.67 27.78 66.22 27.8 65.78 27.84C65.55 27.86 65.33 27.9 65.1 27.93C64.72 27.98 64.35 28.03 63.98 28.11C63.74 28.16 63.51 28.22 63.27 28.28C62.93 28.36 62.58 28.45 62.25 28.56C62.01 28.63 61.78 28.72 61.55 28.8C61.23 28.92 60.91 29.04 60.6 29.18C60.38 29.28 60.15 29.38 59.94 29.49C59.63 29.64 59.34 29.81 59.05 29.98C58.84 30.1 58.64 30.22 58.44 30.35C58.15 30.54 57.87 30.76 57.59 30.97C57.41 31.11 57.23 31.24 57.06 31.39C56.77 31.64 56.49 31.92 56.22 32.19C56.09 32.33 55.94 32.45 55.82 32.59C55.43 33.02 55.06 33.48 54.73 33.97C54.41 34.43 54.13 34.9 53.88 35.39C53.63 35.88 53.41 36.37 53.22 36.88C52.84 37.9 52.59 38.95 52.45 40.03C51.78 45.37 54.02 51.27 58.59 55.77C59.57 56.73 60.65 57.64 61.84 58.45C62.37 58.81 62.91 59.15 63.46 59.47C63.64 59.57 63.82 59.66 64 59.76C64.37 59.96 64.74 60.16 65.12 60.34C65.34 60.44 65.55 60.53 65.77 60.63C66.12 60.78 66.46 60.93 66.81 61.06C66.93 61.11 67.06 61.15 67.19 61.19C66.53 59.72 66.11 58.14 65.97 56.49C65.95 56.25 65.95 56.01 65.94 55.77C65.77 51.89 67.02 47.78 69.54 44.12C73.18 38.82 78.41 35.77 83.89 35.77ZM66.07 41.31C65.31 42.28 63.9 42.45 62.93 41.69L60.14 39.5C59.17 38.74 59 37.33 59.76 36.36L59.76 36.36C60.52 35.39 61.93 35.22 62.9 35.98L65.69 38.17C66.66 38.93 66.83 40.34 66.07 41.31Z",
      "M70.25 59.49C70.29 59.58 70.32 59.68 70.36 59.77C70.7 60.53 71.12 61.26 71.64 61.94C71.75 62.09 71.88 62.22 72 62.37C72 62.37 72 62.37 72 62.37C72.72 63.23 73.57 64.04 74.61 64.75C74.97 65 75.35 65.22 75.72 65.43C75.83 65.49 75.95 65.55 76.06 65.61C76.27 65.72 76.48 65.82 76.7 65.92C76.77 65.95 76.83 65.99 76.9 66.02C77.02 66.07 77.14 66.13 77.26 66.18C77.6 66.32 77.95 66.45 78.3 66.56C78.35 66.58 78.4 66.6 78.45 66.61C78.85 66.73 79.25 66.83 79.65 66.92C79.77 66.94 79.88 66.96 80 66.99C80.3 67.05 80.6 67.09 80.9 67.13C81.03 67.15 81.16 67.16 81.29 67.17C81.62 67.2 81.96 67.22 82.29 67.23C82.37 67.23 82.44 67.23 82.52 67.23C82.62 67.23 82.73 67.22 82.83 67.22C83.25 67.22 83.66 67.19 84.07 67.15C84.24 67.13 84.41 67.1 84.58 67.08C84.92 67.03 85.27 66.97 85.61 66.9C85.79 66.86 85.97 66.82 86.14 66.77C86.49 66.68 86.84 66.57 87.18 66.45C87.33 66.4 87.47 66.36 87.62 66.3C88.1 66.12 88.57 65.91 89.03 65.68C89.09 65.65 89.14 65.61 89.2 65.58C89.6 65.37 89.99 65.14 90.37 64.89C90.51 64.8 90.65 64.69 90.79 64.59C91.08 64.38 91.36 64.16 91.64 63.93C91.78 63.81 91.93 63.69 92.07 63.56C92.34 63.31 92.6 63.05 92.86 62.78C92.98 62.66 93.1 62.54 93.21 62.41C93.56 62 93.91 61.58 94.22 61.12C94.22 61.12 94.22 61.12 94.22 61.12C94.84 60.22 95.34 59.27 95.73 58.29C95.86 57.96 95.97 57.64 96.08 57.3C96.22 56.86 96.33 56.41 96.42 55.96C96.51 55.51 96.58 55.06 96.63 54.61C96.68 54.16 96.7 53.7 96.71 53.25C96.71 52.8 96.7 52.34 96.66 51.9C96.5 50.1 96 48.34 95.17 46.72C94.48 45.36 93.54 44.11 92.41 43.01C91.85 42.47 91.26 41.96 90.6 41.51C90.6 41.51 90.6 41.51 90.6 41.51C90.24 41.27 89.88 41.05 89.52 40.85C89.43 40.8 89.33 40.75 89.24 40.7C88.91 40.53 88.58 40.36 88.24 40.23C88.21 40.22 88.17 40.2 88.14 40.18C87.91 40.09 87.68 40.02 87.45 39.94L87.45 39.94C87.45 39.94 87.45 39.93 87.45 39.92C87.32 39.88 87.19 39.84 87.05 39.8C86.95 39.77 86.86 39.75 86.76 39.72C86.44 39.63 86.12 39.56 85.8 39.51C85.74 39.51 85.69 39.49 85.63 39.48C85.26 39.42 84.9 39.38 84.54 39.36C84.45 39.36 84.36 39.36 84.27 39.35C84.14 39.35 84.02 39.34 83.89 39.34C83.7 39.34 83.52 39.35 83.33 39.36C83.27 39.36 83.21 39.36 83.15 39.36C82.79 39.38 82.43 39.43 82.08 39.49C82 39.5 81.91 39.52 81.83 39.54C81.51 39.6 81.2 39.67 80.88 39.76C80.83 39.77 80.78 39.78 80.73 39.8C80.38 39.9 80.03 40.02 79.69 40.15C79.61 40.18 79.53 40.22 79.45 40.25C79.14 40.38 78.83 40.52 78.52 40.67C78.48 40.69 78.44 40.71 78.41 40.72C78.08 40.89 77.75 41.08 77.42 41.29C77.34 41.34 77.27 41.39 77.19 41.44C76.89 41.64 76.59 41.84 76.3 42.07C76.28 42.09 76.25 42.11 76.22 42.12C75.91 42.36 75.61 42.62 75.31 42.88C75.24 42.94 75.17 43.01 75.09 43.08C74.8 43.34 74.52 43.62 74.25 43.91C74.24 43.92 74.22 43.94 74.21 43.95C73.93 44.25 73.66 44.57 73.39 44.89C73.33 44.97 73.26 45.05 73.2 45.13C72.94 45.46 72.68 45.8 72.44 46.16C72.44 46.16 72.44 46.16 72.44 46.16C72.08 46.69 71.75 47.22 71.45 47.77C70.55 49.4 69.94 51.08 69.64 52.76C69.51 53.5 69.43 54.25 69.43 54.98C69.43 55.26 69.45 55.54 69.46 55.82C69.51 56.78 69.67 57.73 69.96 58.64C70.05 58.94 70.17 59.23 70.29 59.51ZM82.07 52.77C83.05 51.35 84.45 50.33 86.02 49.9C87.24 49.56 88.45 49.61 89.53 50.01C89.94 50.16 90.33 50.36 90.7 50.61C91.5 51.16 91.7 52.25 91.15 53.05C90.6 53.85 89.51 54.05 88.71 53.5C88.71 53.5 88.7 53.5 88.69 53.5C88.05 53.07 87.32 53.18 86.94 53.28C86.18 53.49 85.46 54.03 84.96 54.75C84 56.14 84.08 57.93 85.11 58.67C85.11 58.67 85.11 58.67 85.12 58.68C85.12 58.68 85.12 58.68 85.13 58.69C85.93 59.24 86.13 60.33 85.58 61.13C85.24 61.63 84.69 61.89 84.13 61.89C83.79 61.89 83.44 61.79 83.14 61.58C82.77 61.33 82.45 61.03 82.16 60.7C82.16 60.7 82.16 60.7 82.16 60.7C80.39 58.66 80.27 55.36 82.06 52.76Z",
      ],
    },
    "充电盒": {
      view: "1.32 1.32 97.36 97.36",
      paths: [
      "M28.22 34.37C28.22 32.65 29.62 31.25 31.34 31.25L68.66 31.25C70.38 31.25 71.78 32.65 71.78 34.37L71.78 35.32L98.64 35.32C97.97 23.15 87.89 13.49 75.55 13.49L24.44 13.49C12.11 13.49 2.03 23.15 1.36 35.32L28.22 35.32L28.22 34.37Z",
      "M98.68 36.59L71.78 36.59L71.78 37.53C71.78 39.25 70.38 40.65 68.66 40.65L31.34 40.65C29.62 40.65 28.22 39.25 28.22 37.53L28.22 36.58L1.32 36.59L1.32 36.61L1.32 63.39C1.32 76.16 11.67 86.51 24.44 86.51L75.56 86.51C88.33 86.51 98.68 76.16 98.68 63.39L98.68 36.61L98.68 36.59ZM50 65.02C47.17 65.02 44.88 62.72 44.88 59.89C44.88 57.06 47.17 54.77 50 54.77C52.83 54.77 55.13 57.06 55.13 59.89C55.13 62.72 52.83 65.02 50 65.02Z",
      ],
    },
  };
  /** 标题栏的标记：同一只耳机的轮廓（12 像素画不下镂空，每个路径只取第一圈），纸的颜色，落在墨色的小方块里。 */
  const MARK = `<svg viewBox="0 0 16 16" aria-hidden="true"><g transform="${earbudPlace(WHOLE)}">${MARKS["左耳"].paths.map((d) => {
    const hollow = d.indexOf("M", 1);
    return `<path fill="currentColor" d="${hollow < 0 ? d : d.slice(0, hollow)}"/>`;
  }).join("")}</g></svg>`;
  /** 88 × 88 的圆环：一圈轨道，一段从十二点顺时针的弧，电量占几成弧就走几成，端点是圆的。环里是这一块的图形，环下是名字、读数和一句状态。 */
  function ring(label, level) {
    const tone = stateOf(level);
    const share = tone === "none" ? 0 : level / 100;
    const around = 2 * Math.PI * 39.5;
    const mark = MARKS[label] ?? MARKS["左耳"];
    const tag = tone === "bad" ? "低于提醒线" : tone === "warn" ? "偏低" : "";
    const shape = `<svg class="earmark" viewBox="${mark.view}" aria-hidden="true">${mark.paths.map((d) => `<path fill-rule="evenodd" d="${d}"/>`).join("")}</svg>`;
    return `<div class="ring ${tone}"><span class="disc"><svg viewBox="0 0 88 88" aria-hidden="true"><circle class="track" cx="44" cy="44" r="39.5"/><circle class="arc" cx="44" cy="44" r="39.5" style="stroke-dasharray:${(share * around).toFixed(2)} ${around.toFixed(2)}"/></svg>${shape}</span><span class="name">${label}</span><b>${tone === "none" ? "–" : `${level}%`}</b><span class="tag">${tag}</span></div>`;
  }

  // ============ 首页 ============
  function home() {
    const d = device();
    if (!d) {
      return `<h1>还没有耳机</h1>
        <p class="lede">在 Windows 里配对耳机并连上，它就会出现在这里，电量每 ${SET.interval} 秒读一次。</p>
        <div class="action-row"><p class="meta">配对过但暂时没连着的耳机，会列在“设备”里。</p><button type="button" class="btn filled" data-act="rescan">重新扫描</button></div>
        <div class="section"><h2>EarBuddy 读的是什么</h2><dl class="facts">
          <dt>在哪里配对</dt><dd>Windows 设置里的“蓝牙和其他设备”。</dd>
          <dt>读哪里</dt><dd>Windows 自己记下的电量，不向耳机发送指令。</dd>
          <dt>多久读一次</dt><dd>每 ${SET.interval} 秒一次，耳机休眠时也不去打扰它。</dd>
          <dt>支持哪些</dt><dd>会上报电量的蓝牙耳机，经典蓝牙和低功耗蓝牙都行。</dd>
        </dl></div>`;
    }
    const parts = d.parts.length ? d.parts : [["左耳", null], ["右耳", null]];
    const least = d.parts.length ? Math.min(...d.parts.map(([, level]) => level)) : null;
    const leastName = d.parts.length ? d.parts.find(([, level]) => level === least)[0] : "";
    const line = lines();
    let lede;
    if (least === null) lede = "耳机连着，但 Windows 还没有记下它的电量。把耳机放回充电盒再取出，或者播放几秒声音，通常就会读到。";
    else if (isLow(least)) lede = `${leastName}只剩 ${least}%，已经低于 ${SET.threshold}% 的提醒线。`;
    else if (least <= line.warn) lede = `${leastName} ${least}% 是最低的一块电量，再降一些就该充电了。`;
    else if (SET.threshold > 0) lede = `${leastName} ${least}% 是最低的一块电量，降到 ${SET.threshold}% 时会提醒。`;
    else lede = `${leastName} ${least}% 是最低的一块电量。低电量提醒关着。`;
    const rings = `<div class="rings">${parts.map(([label, level]) => ring(label, level)).join("")}</div>`;
    return `<div class="page-head"><h1>${d.name}</h1><p class="state">${status(link())} · 上次读取 14:32</p></div>
      <p class="lede">${lede}</p>
      ${rings}
      <div class="section"><h2>电量从哪里读</h2><dl class="facts">
        <dt>读取间隔</dt><dd>每 ${SET.interval} 秒</dd>
        <dt>电量记在</dt><dd>${d.kept}</dd>
        <dt>怎么判断已连接</dt><dd>${d.told}</dd>
        <dt>设备地址</dt><dd class="mono">${d.address}</dd>
      </dl></div>
      <div class="action-row"><p class="meta">${d.parts.length ? "读数不对时，把这台电脑上每台设备的属性复制出来，方便排查。" : "等了一会儿还是没有？把这台电脑上每台设备的属性复制出来，方便排查。"}</p>${d.parts.length ? "" : '<button type="button" class="btn" data-act="refresh">重新读取</button>'}<button type="button" class="btn" data-act="copy">复制诊断信息</button></div>`;
  }

  // ============ 设备页 ============
  function devices() {
    const d = device();
    const charge = d && d.parts.length ? d.parts.map(([name, level]) => `${name} ${level}%`).join(" · ") : "";
    const reading = d && d.parts.length ? `Windows 把它的电量记在${d.kept}，每 ${SET.interval} 秒读一次。` : "已连接，但 Windows 还没有记下电量。把耳机放回充电盒再取出，或者播放几秒声音，通常就会读到。";
    const live = d ? `<tr><td>${d.name}<span class="sub mono">${d.address}</span></td><td>${status(link(true))}</td><td>${charge || '<span class="sub">还没有电量读数</span>'}</td><td class="num">现在</td></tr>` : "";
    const details = d ? `<details open><summary>${d.name} 的读取详情</summary><div class="inner">
          <dl class="facts">
            <dt>怎么判断已连接</dt><dd>${d.told}</dd>
            <dt>电量记在</dt><dd>${d.kept}</dd>
            <dt>有的服务</dt><dd>音频、免提通话、遥控</dd>
            <dt>设备节点</dt><dd class="mono">${d.node}</dd>
            <dt>这次读到的</dt><dd>${reading}</dd>
          </dl>
          <div class="action-row flush"><p class="meta">显示不对时，可以复制这台电脑上每台设备的全部属性，交给排查的人。</p><button type="button" class="btn" data-act="copy">复制诊断信息</button></div>
        </div></details>` : "";
    return `<div class="page-head"><h1>设备</h1><p class="state">配对过 ${d ? 2 : 1} 台</p></div>
      <p class="lede">读的是 Windows 记下的电量，不向耳机发指令，不会唤醒耳机，也不耗它的电。</p>
      <div class="section"><h2>这台电脑配对过的耳机</h2>
        <table><thead><tr><th scope="col">设备</th><th scope="col">状态</th><th scope="col">电量</th><th scope="col" class="num">上次连接</th></tr></thead><tbody>
          ${live}
          <tr><td>${OTHER.name}<span class="sub mono">${OTHER.address}</span></td><td>${status(plug(false))}</td><td><span class="sub">连上后若上报电量，会显示在这里</span></td><td class="num">${OTHER.last}</td></tr>
        </tbody></table>
        ${details}
      </div>`;
  }

  // ============ 设置页 ============
  function seg(key, options) {
    const current = key === "theme" ? state.theme : SET[key];
    const buttons = options.map(([value, label, ico]) => {
      const on = String(current) === String(value);
      return `<button type="button" class="opt seg-opt${on ? " sel" : ""}" aria-pressed="${on}" data-val="${value}"><span class="bend">${ico ? trayIcon(ico, 62) : ""}${lab(label)}</span></button>`;
    }).join("");
    return `<div class="seg" data-key="${key}" data-lens="seg:${key}" role="group" aria-label="${SEG_LABEL[key] || key}">${LENS()}${buttons}</div>`;
  }
  /** 开关：一层轨道，一颗钮。钮有两层：实白的，和途中才显出来的透明玻璃。 */
  const sw = (key, label) => `<button type="button" class="switch" role="switch" aria-checked="${SET[key]}" aria-label="${label}" data-toggle="${key}"><span class="track"></span><span class="knob"><span class="solid"></span><span class="live"></span></span></button>`;
  const DEVICES = [["auto", "自动（连着的那台）"], ["AirPlus Pro", "AirPlus Pro"], ["iKF-R1", "iKF-R1"]];
  /** 下拉：一枚清玻璃的按钮和它的列表。列表从按钮里鼓出来，两者之间先拉出一段细颈（留 12 像素给它）。 */
  function pick() {
    const chosen = DEVICES.find(([value]) => value === SET.device) || DEVICES[0];
    return `<div class="select">
          <button type="button" class="btn" aria-haspopup="listbox" aria-expanded="false" aria-label="跟随的设备：${chosen[1]}"><span class="value">${chosen[1]}</span>${icon("chevron", 16).replace('class="i"', 'class="i chev"')}</button>
          <div class="pop"><span class="neck"></span><div class="list"><ul role="listbox" aria-label="跟随的设备">${DEVICES.map(([value, label], i) => `<li role="option" aria-selected="${value === chosen[0]}" data-pick="${value}" style="--i:${i}">${label}</li>`).join("")}</ul></div></div>
        </div>`;
  }
  function settings() {
    const cols = samples();
    const cell = (dark, col) => `<span class="head"><span class="strip ${dark ? "dark" : "light"}">${trayIcon(SET.tray, col.level, col.kind)}</span></span>`;
    return `<h1>设置</h1>
      <p class="lede">改动立即生效并保存。</p>
      <div class="section"><h2>托盘图标</h2><div class="rows">
        <div class="row wide"><div class="text"><b>深色和浅色任务栏上各档电量的样子</b><span>现在显示的是${SOURCE_NAME[SET.source]}那一块。</span></div>
          <div class="preview"><span class="head"></span>${cols.map((col) => `<span class="head">${col.label}</span>`).join("")}<span class="head">深色任务栏</span>${cols.map((col) => cell(true, col)).join("")}<span class="head">浅色任务栏</span>${cols.map((col) => cell(false, col)).join("")}</div></div>
        <div class="row"><div class="text"><b>样式</b></div><div class="control">${seg("tray", [["percent", "百分比", "percent"], ["bar", "电量条", "bar"], ["signal", "信号塔", "signal"]])}</div></div>
        <div class="row"><div class="text"><b>显示哪块电量</b></div><div class="control">${seg("source", [["lowest", "最低的"], ["left", "左耳"], ["right", "右耳"], ["case", "充电盒"], ["average", "平均"]])}</div></div>
        <div class="row"><div class="text"><b>跟随的设备</b><span>选“自动”时，是当前连着、会上报电量的那一台。</span></div>
          <div class="control">${pick()}</div></div></div>
      </div></div>
      <div class="section"><h2>读取</h2><div class="rows">
        <div class="row"><div class="text"><b>多久读一次</b><span>读的是 Windows 自己记下的电量，不会唤醒耳机。</span></div><div class="control">${seg("interval", [[2, "2 秒"], [5, "5 秒"], [10, "10 秒"], [30, "30 秒"], [60, "1 分钟"], [120, "2 分钟"]])}</div></div>
        <div class="row"><div class="text"><b>只看音频设备</b><span>鼠标、键盘这类不显示。</span></div><div class="control">${sw("audioOnly", "只看音频设备")}</div></div>
      </div></div>
      <div class="section"><h2>低电量提醒</h2><div class="rows">
        <div class="row"><div class="text"><b>提醒线</b><span>最低的那块电量降到这条线，托盘图标变红。</span></div><div class="control">${seg("threshold", [[0, "不提醒"], [10, "10%"], [20, "20%"], [30, "30%"], [50, "50%"]])}</div></div>
        <div class="row"><div class="text"><b>同时发 Windows 通知</b><span>到达提醒线时发一条，充上电或断开后才会再次提醒。</span></div><div class="control"><span class="meta">已获允许</span>${sw("notify", "发 Windows 通知")}</div></div>
      </div></div>
      <div class="section"><h2>语言与外观</h2><div class="rows">
        <div class="row"><div class="text"><b>界面语言</b><span>界面上的文字用哪种语言。跟随系统时，Windows 换语言，这里也跟着换。</span></div><div class="control">${seg("lang", [["system", "跟随系统"], ["zh", "简体中文"], ["en", "English"]])}</div></div>
        <div class="row"><div class="text"><b>外观</b><span>界面的深浅。跟随系统时，Windows 换外观，这里也跟着换。</span></div><div class="control">${seg("theme", [["system", "跟随系统"], ["light", "浅色"], ["dark", "深色"]])}</div></div>
        <div class="row"><div class="text"><b>界面动效</b><span>换页、透镜、按钮和下拉的弹簧过渡；关闭后完全静止。</span></div><div class="control">${sw("motion", "界面动效").replace(`aria-checked="${SET.motion}"`, `aria-checked="${state.motion}"`)}</div></div>
      </div></div>
      <div class="section"><h2>窗口</h2><div class="rows">
        <div class="row"><div class="text"><b>关闭按钮</b><span>选“关闭主界面”时，点 × 只收起窗口，EarBuddy 继续在托盘里工作；选“退出”则结束程序。</span></div><div class="control">${seg("close", [["hide", "关闭主界面"], ["quit", "退出"]])}</div></div>
      </div></div>
      <div class="section"><h2>启动</h2><div class="rows">
        <div class="row"><div class="text"><b>开机自动启动</b></div><div class="control">${sw("login", "开机自动启动")}</div></div>
        <div class="row"><div class="text"><b>启动时打开窗口</b><span>关掉后，启动时只出现在托盘里。</span></div><div class="control">${sw("openAtStart", "启动时打开窗口")}</div></div>
        <div class="row"><div class="text"><b>恢复默认设置</b></div><div class="control"><button type="button" class="btn small" data-act="reset">恢复默认</button></div></div>
      </div></div>
      <p class="foot">EarBuddy ${VERSION} · <a href="${REPO}" target="_blank" rel="noopener noreferrer">GitHub 仓库 ↗</a> · <button type="button" class="link" data-act="licences">开源许可</button></p>`;
  }

  const PAGES = { home, devices, settings };
  const win = document.getElementById("window");
  const bar = document.getElementById("bar");
  const before = new Map();
  let shownPage = null;

  // ============ 桌面壁纸：一张平涂的风景，隔着玻璃看会化开 ============
  function wall(dark) {
    const sky = dark ? ["#080c26", "#271d55", "#52306c"] : ["#8fb8ff", "#ffc7a8", "#ff9e86"];
    const ridge = dark ? ["#35357a", "#23255c", "#11133a"] : ["#c08fd0", "#8a6fcf", "#4d4fa8"];
    const glow = dark ? "#8f7bd8" : "#ffb469";
    const dots = dark ? [[120, 90, 1.6], [210, 40, 1.1], [330, 150, 1.4], [470, 60, 1.1], [620, 180, 1.6], [760, 70, 1.2], [900, 40, 1.2], [1320, 90, 1.7], [1450, 200, 1.2], [1540, 50, 1.4], [40, 200, 1.4], [250, 260, 1.1], [1400, 330, 1.2], [1040, 130, 1.3]] : [];
    const stars = dots.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join("");
    const far = "M0 590 C130 520 210 640 330 580 C430 530 480 470 580 560 C660 630 700 620 790 560 C880 500 930 480 1010 560 C1090 640 1150 640 1240 570 C1330 500 1400 560 1480 600 C1540 630 1580 610 1600 600 V1000 H0 Z";
    const mid = "M0 710 C120 650 220 720 330 680 C440 640 520 600 620 670 C720 740 800 700 900 650 C1000 600 1080 640 1180 700 C1280 760 1380 700 1480 660 C1540 640 1580 660 1600 670 V1000 H0 Z";
    const near = "M0 850 C140 790 260 860 400 820 C540 780 640 760 760 820 C880 880 1000 830 1120 800 C1240 770 1360 840 1480 830 C1540 825 1580 815 1600 810 V1000 H0 Z";
    const moon = dark ? '<circle cx="1010" cy="540" r="40" fill="#f4f0e2"/>' : '<circle cx="1010" cy="540" r="78" fill="#fff3c9"/>';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="0.62" stop-color="${sky[1]}"/><stop offset="1" stop-color="${sky[2]}"/></linearGradient><radialGradient id="g"><stop offset="0" stop-color="${glow}" stop-opacity="0.6"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient></defs><rect width="1600" height="1000" fill="url(#k)"/><circle cx="1010" cy="540" r="320" fill="url(#g)"/>${moon}<g fill="#ffffff" opacity="${dark ? 0.9 : 1}">${stars}</g><path d="${far}" fill="${ridge[0]}"/><path d="${mid}" fill="${ridge[1]}"/><path d="${near}" fill="${ridge[2]}"/></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  }

  // ============ 弹簧：只在有东西在动的时候跑 ============
  // 一条弹簧由两个数定下来：响应时间（秒）是它一整个自由的周期，阻尼比决定它荡不荡——1 刚好不荡，0.42 会冲过头两成多。
  // CSS 里的 linear() 缓动（--ease-*）就是这几条弹簧的采样。
  function spring(response, zeta) {
    const w0 = (2 * Math.PI) / response;
    return { k: w0 * w0, c: 2 * zeta * w0 };
  }
  const TRAVEL = spring(0.42, 0.72); // 透镜从一项荡到另一项
  const JELLY = spring(0.5, 0.5); // 透镜大小的回弹
  const FADE = spring(0.28, 1); // 药丸和玻璃之间的切换
  const KNOB = spring(0.45, 0.62); // 开关的钮
  /** 一条弹簧走一步：value 追着 target，speed 是它此刻的速度。 */
  function run(part, value, speed, target, dt) {
    const push = -part.k * (value - target) - part.c * speed;
    return [value + (speed + push * dt) * dt, speed + push * dt];
  }
  const movers = new Set();
  let frame = 0;
  let last = 0;
  function wake() {
    if (!frame) frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    frame = 0;
    const dt = Math.min(0.032, last ? (now - last) / 1000 : 0.016);
    last = now;
    for (const mover of [...movers]) if (!mover(dt)) movers.delete(mover);
    if (movers.size) frame = requestAnimationFrame(tick);
    else last = 0;
  }
  /** 玻璃在动：材质是液态玻璃，动效开着。否则一切直接到位。 */
  const springing = () => state.motion && state.glass;

  // ============ 会走的透镜：侧栏选中的行、分段控件选中的段 ============
  const lenses = new Map();
  let held = null;
  let lensHandled = false;
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

  function drawLens(at) {
    at.lens.style.width = at.w + "px";
    at.lens.style.height = at.h + "px";
    at.lens.style.transform = `translate(${at.x}px, ${at.y}px) scale(${at.sx}, ${at.sy})`;
    at.lens.style.setProperty("--live", at.live.toFixed(3));
    // 透镜盖住的那一行，文字以透镜的中心放大一成，颜色读成选中的那一种：盖住多少变多少，透镜落回药丸时文字回到原样。
    const cx = at.x + at.w / 2;
    const cy = at.y + at.h / 2;
    for (const row of at.items) {
      // 盖住多少，只按透镜走的那条轴算：竖着走的透镜（侧栏）横着盖满整行，横着走的（分段控件）竖着盖满整段。
      const [from, span, lens, reach] = at.sideways ? [row.x, row.w, at.x, at.w] : [row.y, row.h, at.y, at.h];
      const cover = clamp((Math.min(from + span, lens + reach) - Math.max(from, lens)) / span, 0, 1);
      const pull = cover * at.live;
      row.item.style.setProperty("--bx", ((row.x + row.w / 2 - cx) * 0.1 * pull).toFixed(2) + "px");
      row.item.style.setProperty("--by", ((row.y + row.h / 2 - cy) * 0.1 * pull).toFixed(2) + "px");
      row.item.style.setProperty("--bs", (1 + 0.1 * pull).toFixed(4));
      row.item.style.setProperty("--bc", cover.toFixed(3));
    }
  }
  function stepLens(at, dt) {
    // 动效或材质在中途被关掉：直接到位。
    if (!springing()) {
      [at.x, at.y, at.w, at.h] = [at.tx, at.ty, at.tw, at.th];
      at.live = 0;
      at.sx = at.sy = 1;
      at.held = false;
      at.box.classList.remove("moving");
      drawLens(at);
      return false;
    }
    [at.x, at.vx] = run(TRAVEL, at.x, at.vx, at.tx, dt);
    [at.y, at.vy] = run(TRAVEL, at.y, at.vy, at.ty, dt);
    [at.w, at.vw] = run(TRAVEL, at.w, at.vw, at.tw, dt);
    [at.h, at.vh] = run(TRAVEL, at.h, at.vh, at.th, dt);
    [at.sx, at.vsx] = run(JELLY, at.sx, at.vsx, at.held ? 1.05 : 1, dt);
    [at.sy, at.vsy] = run(JELLY, at.sy, at.vsy, at.held ? 1.12 : 1, dt);
    // 到位了就不再是“走着”：玻璃淡去，药丸回来，透镜回到文字的下面。
    const still = !at.held && [at.x - at.tx, at.y - at.ty, at.w - at.tw, at.h - at.th].every((gap) => Math.abs(gap) < 0.35) && [at.vx, at.vy, at.vw, at.vh].every((speed) => Math.abs(speed) < 24);
    [at.live, at.vlive] = run(FADE, at.live, at.vlive, !still ? 1 : 0, dt);
    if (still && at.live < 0.03) at.box.classList.remove("moving");
    drawLens(at);
    if (!(still && at.live < 0.004 && Math.abs(at.sx - 1) < 0.004 && Math.abs(at.sy - 1) < 0.004)) return true;
    // 停下前把最后一点点误差抹平：药丸正好落在那一项上，文字不发虚。
    [at.x, at.y, at.w, at.h] = [at.tx, at.ty, at.tw, at.th];
    at.live = 0;
    at.sx = at.sy = 1;
    at.box.classList.remove("moving");
    drawLens(at);
    return false;
  }
  /** 按住时透镜追着指针：横向的分段控件沿轨道走，竖向的侧栏沿列表走，都不出界。`w`、`h` 是按下的那一项的大小。 */
  function aimLens(at, px, py) {
    at.tw = at.press.w;
    at.th = at.press.h;
    if (at.sideways) {
      at.tx = clamp(px - at.tw / 2, 0, at.box.clientWidth - at.tw);
      at.ty = 2;
    } else {
      at.tx = 0;
      at.ty = clamp(py - at.th / 2, 0, at.box.clientHeight - at.th);
    }
  }
  /** 让透镜停到 `item` 那一项上。 */
  function restLens(at, item) {
    at.tw = item.offsetWidth;
    at.th = item.offsetHeight;
    at.tx = item.offsetLeft;
    at.ty = item.offsetTop;
  }
  /** 重画之后把每枚透镜接上：从上一枚的位置接着荡，或者直接放好。 */
  function mountLenses(animate) {
    // 上一枚的弹簧不再走：它的层已经不在了。
    for (const old of lenses.values()) movers.delete(old.step);
    lenses.clear();
    held = null;
    win.querySelectorAll("[data-lens]").forEach((box) => {
      const chosen = box.querySelector(":scope > button.opt.sel");
      const lens = box.querySelector(":scope > .lens");
      if (!chosen || !lens) return;
      const items = [...box.querySelectorAll(":scope > button.opt")].map((item) => ({ item, x: item.offsetLeft, y: item.offsetTop, w: item.offsetWidth, h: item.offsetHeight }));
      const at = { box, lens, x: 0, y: 0, w: 0, h: 0, vx: 0, vy: 0, vw: 0, vh: 0, sx: 1, sy: 1, vsx: 0, vsy: 0, live: 0, vlive: 0, held: false, press: null,
        sideways: items[1] ? items[1].y === items[0].y : true, // 各项排在同一行上（分段控件）才横着走；侧栏是竖着的一列
        items };
      at.step = (dt) => stepLens(at, dt);
      restLens(at, chosen);
      const saved = animate && springing() ? before.get(box.dataset.lens) : null;
      const movedAway = saved && [saved.x - at.tx, saved.y - at.ty, saved.w - at.tw, saved.h - at.th].some((gap) => Math.abs(gap) > 1);
      if (movedAway) {
        // 从上一项动身：药丸隐去，玻璃先顺着走的方向胀一下（14%）、横着收一点（6%），再荡过去。
        [at.x, at.y, at.w, at.h] = [saved.x, saved.y, saved.w, saved.h];
        [at.sx, at.sy] = at.sideways ? [1.14, 0.94] : [0.94, 1.14];
        box.classList.add("moving");
        movers.add(at.step);
      } else [at.x, at.y, at.w, at.h] = [at.tx, at.ty, at.tw, at.th];
      lenses.set(box.dataset.lens, at);
      drawLens(at);
    });
    wake();
  }
  /** 选中一项：侧栏换页，分段控件改设置。两者都会重画，透镜从记下的位置接着荡。 */
  function choose(button) {
    if (button.dataset.nav) {
      state.p = button.dataset.nav;
      render();
    } else if (button.dataset.val !== undefined) {
      const key = button.closest(".seg").dataset.key;
      const raw = button.dataset.val;
      if (key === "theme") state.theme = raw;
      else SET[key] = /^\d+$/.test(raw) ? Number(raw) : raw;
      render();
    }
  }
  document.addEventListener("pointerdown", (event) => {
    if (!(event.target instanceof Element)) return;
    lensHandled = false;
    const button = event.target.closest("[data-lens] > button.opt");
    if (button && springing()) {
      const box = button.closest("[data-lens]");
      const at = lenses.get(box.dataset.lens);
      if (!at) return;
      at.held = true;
      at.press = { w: button.offsetWidth, h: button.offsetHeight };
      const rect = box.getBoundingClientRect();
      aimLens(at, event.clientX - rect.left, event.clientY - rect.top);
      box.classList.add("moving");
      held = { at, button, pointer: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
      box.setPointerCapture(event.pointerId);
      movers.add(at.step);
      wake();
      return;
    }
    const piece = event.target.closest(".switch[data-toggle]");
    if (piece && knobs.has(piece)) {
      drag = { piece, pointer: event.pointerId, x: event.clientX, from: knobs.get(piece).x, moved: false };
      piece.setPointerCapture(event.pointerId);
      return;
    }
    const btn = event.target.closest(".btn:not(.filled)");
    if (btn) {
      pull = { btn, pointer: event.pointerId, x: event.clientX, y: event.clientY };
      btn.setPointerCapture(event.pointerId);
      btn.classList.remove("gel");
    }
  });
  let drag = null;
  let pull = null;
  document.addEventListener("pointermove", (event) => {
    if (held && event.pointerId === held.pointer) {
      const rect = held.at.box.getBoundingClientRect();
      aimLens(held.at, event.clientX - rect.left, event.clientY - rect.top);
      if (Math.hypot(event.clientX - held.x, event.clientY - held.y) > 4) held.moved = true;
      wake();
    }
    if (drag && event.pointerId === drag.pointer) {
      const at = knobs.get(drag.piece);
      at.x = clamp(drag.from + event.clientX - drag.x, 0, KNOB_TRAVEL);
      if (Math.abs(event.clientX - drag.x) > 5) drag.moved = true;
      drawKnob(at);
    }
    if (pull && event.pointerId === pull.pointer) {
      const dx = event.clientX - pull.x;
      const dy = event.clientY - pull.y;
      const reach = Math.min(28, Math.hypot(dx, dy)); // 橡皮筋：最多只当拖了 28 像素
      if (reach < 4) return;
      const stretch = reach / 28;
      const style = pull.btn.style;
      pull.btn.classList.add("pull");
      const share = reach / (Math.hypot(dx, dy) || 1); // 顺着拉的方向只跟出去三分之一
      style.setProperty("--tx", (dx * 0.32 * share).toFixed(1) + "px");
      style.setProperty("--ty", (dy * 0.32 * share).toFixed(1) + "px");
      style.setProperty("--ra", (Math.atan2(dy, dx) * 180 / Math.PI).toFixed(1) + "deg");
      style.setProperty("--sx", (1 + 0.24 * stretch).toFixed(3));
      style.setProperty("--sy", (1 - 0.15 * stretch).toFixed(3));
      style.setProperty("--s", "1");
      pull.stretched = true;
    }
  });
  /** 松开按钮：去掉拉扯，让它像胶一样荡回来。 */
  function letGo() {
    const btn = pull.btn;
    const style = btn.style;
    btn.classList.remove("pull");
    if (pull.stretched) {
      ["--tx", "--ty", "--ra"].forEach((name) => style.setProperty(name, name === "--ra" ? "0deg" : "0px"));
      style.setProperty("--sx", "1");
      style.setProperty("--sy", "1");
      btn.classList.add("gel");
      btn.addEventListener("transitionend", () => btn.classList.remove("gel"), { once: true });
    }
    style.removeProperty("--s");
    pull = null;
  }
  function pointerEnd(event) {
    if (held && event.pointerId === held.pointer) {
      const at = held.at;
      at.held = false;
      at.press = null;
      // 松手的地方是哪一项，透镜就落到哪一项，那就是选中的；落在外面，它回到原来选中的那一项。
      const under = document.elementFromPoint(event.clientX, event.clientY);
      const item = under instanceof Element ? under.closest("[data-lens] > button.opt") : null;
      const chosen = item && item.closest("[data-lens]") === at.box ? item : at.box.querySelector("button.opt.sel");
      restLens(at, chosen);
      movers.add(at.step);
      wake();
      if (item && item.closest("[data-lens]") === at.box) {
        lensHandled = true;
        choose(item);
      }
      held = null;
    }
    if (drag && event.pointerId === drag.pointer) {
      const at = knobs.get(drag.piece);
      const was = drag.piece.getAttribute("aria-checked") === "true";
      setSwitch(drag.piece, drag.moved ? at.x > KNOB_TRAVEL / 2 : !was, true);
      drag = null;
    }
    if (pull && event.pointerId === pull.pointer) letGo();
  }
  document.addEventListener("pointerup", pointerEnd);
  document.addEventListener("pointercancel", pointerEnd);

  // ============ 开关：钮在途中胀成透镜 ============
  const KNOB_TRAVEL = 18;
  const knobs = new Map();
  function drawKnob(at) {
    const p = clamp(at.x / KNOB_TRAVEL, 0, 1);
    const mid = Math.pow(4 * p * (1 - p), 0.8); // 两头是 0，中间是 1
    at.knob.style.setProperty("--kx", at.x.toFixed(2) + "px");
    at.knob.style.setProperty("--ks", (1 + 0.55 * mid).toFixed(3));
    at.knob.style.setProperty("--kl", mid.toFixed(3));
  }
  function stepKnob(at, dt) {
    [at.x, at.vx] = run(KNOB, at.x, at.vx, at.tx, dt);
    // 停下来之前把最后一点点误差抹平：停在端口上，文字不发虚。
    const going = Math.abs(at.x - at.tx) > 0.05 || Math.abs(at.vx) > 3;
    if (!going) at.x = at.tx;
    drawKnob(at);
    return going;
  }
  function setSwitch(piece, on, animate) {
    const key = piece.dataset.toggle;
    if (key === "motion") {
      state.motion = on;
      document.documentElement.dataset.motion = state.motion ? "on" : "off";
      syncBar();
    } else SET[key] = on;
    piece.setAttribute("aria-checked", String(on));
    const at = knobs.get(piece);
    at.tx = on ? KNOB_TRAVEL : 0;
    if (animate && springing()) {
      movers.add(at.step);
      wake();
    } else {
      at.x = at.tx;
      at.vx = 0;
      drawKnob(at);
    }
  }
  function mountKnobs() {
    knobs.clear();
    drag = null;
    win.querySelectorAll(".switch[data-toggle]").forEach((piece) => {
      const at = { piece, knob: piece.querySelector(".knob"), x: 0, vx: 0, tx: 0 };
      at.step = (dt) => stepKnob(at, dt);
      at.tx = at.x = piece.getAttribute("aria-checked") === "true" ? KNOB_TRAVEL : 0;
      knobs.set(piece, at);
      drawKnob(at);
    });
  }

  // ============ 下拉：列表从按钮里鼓出来 ============
  let openBox = null;
  function openSelect(box) {
    box.classList.remove("closing");
    box.classList.add("open");
    box.querySelector(".btn").setAttribute("aria-expanded", "true");
    openBox = box;
  }
  function closeSelect() {
    if (!openBox) return;
    const box = openBox;
    openBox = null;
    box.classList.remove("open");
    box.querySelector(".btn").setAttribute("aria-expanded", "false");
    if (springing()) box.querySelector(".list").addEventListener("animationend", () => box.classList.remove("closing"), { once: true });
    else box.classList.remove("closing");
    box.classList.add("closing");
  }
  function pickDevice(value) {
    SET.device = value;
    const box = win.querySelector(".select");
    const label = DEVICES.find(([item]) => item === value)[1];
    box.querySelector(".value").textContent = label;
    box.querySelector(".btn").setAttribute("aria-label", "跟随的设备：" + label);
    box.querySelectorAll("[data-pick]").forEach((item) => item.setAttribute("aria-selected", String(item.dataset.pick === value)));
  }

  // ============ 桌面壁纸：一张平涂的风景，隔着玻璃看会化开 ============
  function wall(dark) {
    const sky = dark ? ["#080c26", "#271d55", "#52306c"] : ["#8fb8ff", "#ffc7a8", "#ff9e86"];
    const ridge = dark ? ["#35357a", "#23255c", "#11133a"] : ["#c08fd0", "#8a6fcf", "#4d4fa8"];
    const glow = dark ? "#8f7bd8" : "#ffb469";
    const dots = dark ? [[120, 90, 1.6], [210, 40, 1.1], [330, 150, 1.4], [470, 60, 1.1], [620, 180, 1.6], [760, 70, 1.2], [900, 40, 1.2], [1320, 90, 1.7], [1450, 200, 1.2], [1540, 50, 1.4], [40, 200, 1.4], [250, 260, 1.1], [1400, 330, 1.2], [1040, 130, 1.3]] : [];
    const stars = dots.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join("");
    const far = "M0 590 C130 520 210 640 330 580 C430 530 480 470 580 560 C660 630 700 620 790 560 C880 500 930 480 1010 560 C1090 640 1150 640 1240 570 C1330 500 1400 560 1480 600 C1540 630 1580 610 1600 600 V1000 H0 Z";
    const mid = "M0 710 C120 650 220 720 330 680 C440 640 520 600 620 670 C720 740 800 700 900 650 C1000 600 1080 640 1180 700 C1280 760 1380 700 1480 660 C1540 640 1580 660 1600 670 V1000 H0 Z";
    const near = "M0 850 C140 790 260 860 400 820 C540 780 640 760 760 820 C880 880 1000 830 1120 800 C1240 770 1360 840 1480 830 C1540 825 1580 815 1600 810 V1000 H0 Z";
    const moon = dark ? '<circle cx="1010" cy="540" r="40" fill="#f4f0e2"/>' : '<circle cx="1010" cy="540" r="78" fill="#fff3c9"/>';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="0.62" stop-color="${sky[1]}"/><stop offset="1" stop-color="${sky[2]}"/></linearGradient><radialGradient id="g"><stop offset="0" stop-color="${glow}" stop-opacity="0.6"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient></defs><rect width="1600" height="1000" fill="url(#k)"/><circle cx="1010" cy="540" r="320" fill="url(#g)"/>${moon}<g fill="#ffffff" opacity="${dark ? 0.9 : 1}">${stars}</g><path d="${far}" fill="${ridge[0]}"/><path d="${mid}" fill="${ridge[1]}"/><path d="${near}" fill="${ridge[2]}"/></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  }

  // ============ 渲染 ============
  /** 换页：旧的一页留在原地淡出，新的一页淡入。两层都不带背景，纸面不会闪。 */
  function crossfade(ghost) {
    if (!ghost) return;
    ghost.removeAttribute("id");
    ghost.setAttribute("aria-hidden", "true");
    win.querySelector(".page").appendChild(ghost);
    const leaving = ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: "ease-in", fill: "forwards" });
    leaving.onfinish = () => ghost.remove();
    win.querySelector("#content").animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: EASE_OUT });
  }
  /** 记下透镜现在在哪，重画后它们从那里接着荡。 */
  function remember() {
    before.clear();
    lenses.forEach((at, id) => before.set(id, { x: at.x, y: at.y, w: at.w, h: at.h }));
  }
  function render(animate = true) {
    const root = document.documentElement;
    const oldPane = win.querySelector(".page");
    const stay = shownPage === state.p;
    const stick = stay && oldPane ? oldPane.scrollTop : 0;
    let ghost = null;
    if (animate && state.motion && oldPane && !stay) {
      ghost = win.querySelector("#content").cloneNode(true);
      ghost.classList.add("ghost");
      ghost.style.top = -oldPane.scrollTop + "px";
    }
    remember();
    shownPage = state.p;
    root.dataset.mode = mode();
    root.dataset.motion = state.motion ? "on" : "off";
    root.style.setProperty("--wall", wall(mode() === "dark"));
    win.className = "window " + (state.glass ? "glass" : "solid");
    win.innerHTML = shell(PAGES[state.p]());
    win.querySelector(".page").scrollTop = stick;
    syncBar();
    mountLenses(animate);
    mountKnobs();
    requestAnimationFrame(() => crossfade(ghost));
  }

  // ============ 看图用的那一排 ============
  const BAR = [
    ["页面", "p", [["home", "首页"], ["devices", "设备"], ["settings", "设置"]]],
    ["数据", "s", [["normal", "正常"], ["low", "低电量"], ["nocase", "不报充电盒"], ["silent", "不报电量"], ["empty", "没有设备"]]],
    ["材质", "glass", [["1", "液态玻璃"], ["0", "纯色"]]],
    ["动效", "motion", [["1", "开"], ["0", "关"]]],
    ["外观", "theme", [["system", "跟随系统"], ["light", "浅色"], ["dark", "深色"]]],
  ];
  function buildBar() {
    bar.innerHTML = BAR.map(([label, key, options]) => `<div class="group"><span class="label">${label}</span>${options.map(([value, name]) => `<button type="button" class="toggle" data-bar="${key}" data-v="${value}">${name}</button>`).join("")}</div>`).join("");
  }
  function syncBar() {
    bar.querySelectorAll("[data-bar]").forEach((button) => {
      const key = button.dataset.bar;
      const value = key === "glass" || key === "motion" ? button.dataset.v === "1" : button.dataset.v;
      button.setAttribute("aria-pressed", String(state[key] === value));
    });
  }

  function doAct(el) {
    const act = el.dataset.act;
    if (act === "reset") {
      Object.keys(DEFAULTS).forEach((key) => {
        SET[key] = DEFAULTS[key];
      });
      state.theme = "system";
      render();
    } else if (act === "copy") {
      el.textContent = "已复制到剪贴板";
      setTimeout(render, 1600);
    } else if (act === "refresh" || act === "rescan") {
      if (el.classList.contains("icon")) el.querySelector("svg").animate([{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }], { duration: 700, iterations: 2 });
      else el.textContent = "已读取";
      setTimeout(render, 1400);
    } else if (act === "licences") {
      state.licences = true;
      render();
    } else if (act === "licences-close") {
      // 关得比开得快：面板缩一点、淡去，暗下去的页面跟着亮回来。
      state.licences = false;
      if (springing()) {
        win.classList.add("closing");
        setTimeout(render, 210);
      } else render();
    }
  }
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && (state.licences || openBox)) {
      if (state.licences) doAct({ dataset: { act: "licences-close" } });
      else closeSelect();
    }
  });

  // ============ 事件 ============
  document.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    // 透镜和开关由指针按下、松开那一套管；这里只接键盘触发的。
    if (lensHandled && target.closest("[data-lens]")) {
      lensHandled = false;
      return;
    }
    const barToggle = target.closest(".bar [data-bar]");
    if (barToggle) {
      const key = barToggle.dataset.bar;
      state[key] = key === "glass" || key === "motion" ? barToggle.dataset.v === "1" : barToggle.dataset.v;
      render();
      return;
    }
    const option = target.closest(".pop [data-pick]");
    if (option) {
      pickDevice(option.dataset.pick);
      closeSelect();
      return;
    }
    const trigger = target.closest(".select > .btn");
    if (trigger) {
      if (openBox) closeSelect();
      else openSelect(trigger.closest(".select"));
      return;
    }
    if (openBox && !target.closest(".select")) closeSelect();
    const toggle = target.closest(".switch[data-toggle]");
    if (toggle) {
      if (event.detail === 0) setSwitch(toggle, toggle.getAttribute("aria-checked") !== "true", true);
      return;
    }
    // 材质是纯色或者动效关着时，透镜不经过指针那一套，选中还是走点击。
    if (target.closest("[data-lens] > button.opt") && !springing()) {
      choose(target.closest("[data-lens] > button.opt"));
      return;
    }
    const act = target.closest("[data-act]");
    if (act) doAct(act);
  });

  // ============ 启动：地址栏 ?p=home&s=normal&bar=0&glass=0&motion=0&theme=dark ============
  const params = new URLSearchParams(location.search);
  if (PAGES[params.get("p")]) state.p = params.get("p");
  if (params.get("s") in SAMPLES) state.s = params.get("s");
  if (params.has("glass")) state.glass = params.get("glass") !== "0";
  if (params.has("motion")) state.motion = params.get("motion") !== "0";
  if (["system", "light", "dark"].includes(params.get("theme"))) state.theme = params.get("theme");
  if (params.get("bar") === "0") bar.classList.add("off");
  if (params.has("open")) state.openAtLoad = true;
  buildBar();
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    if (state.theme === "system") render(false);
  });
  render(false);
  document.fonts.ready.then(() => render(false));
  // 看图用：?open=1 直接把下拉展开，?hold=seg:tray（或 nav）让一枚透镜停在玻璃的状态（两段之间、亮着），方便截图。等字体齐了再摆，免得随后的重画把它冲掉。
  if (params.has("open")) setTimeout(() => openSelect(win.querySelector(".select")), 350);
  if (params.get("hold")) {
    document.fonts.ready.then(() => setTimeout(() => {
      const box = win.querySelector(`[data-lens="${params.get("hold")}"]`);
      if (!box) return;
      const at = lenses.get(box.dataset.lens);
      const items = [...box.querySelectorAll("button.opt")];
      at.held = true;
      at.press = { w: items[1].offsetWidth, h: items[1].offsetHeight };
      at.tw = at.press.w;
      at.th = at.press.h;
      const far = items[items.length - 1];
      at.tx = at.sideways ? (items[1].offsetLeft + far.offsetLeft) / 2 : items[1].offsetLeft;
      at.ty = at.sideways ? 2 : (items[1].offsetTop + far.offsetTop) / 2;
      at.live = 1;
      box.classList.add("moving");
      movers.add(at.step);
      wake();
    }, 350));
  }
})();
