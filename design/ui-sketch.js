// EarBuddy 界面设计稿的脚本：四档模拟数据、三个页面、换页和切换时的动效。说明见 ui-sketch.html。
(() => {
  "use strict";

  // ============ 数据 ============
  const REPO = "https://github.com/bluedev_/earbuddy";
  const VERSION = "1.1.0";
  // 四档模拟数据。真应用里这些都来自 Windows 记下的设备属性。
  const NODE = "BTHENUM\\DEV_A1B2C3D4E5F6\\7&3025E752&0&BLUETOOTHDEVICE_A1B2C3D4E5F6";
  const AIRPLUS = { name: "AirPlus Pro", address: "A1:B2:C3:D4:E5:F6", kept: "免提通话记录里", told: "它的声音设备正在使用", node: NODE };
  const SAMPLES = {
    normal: { ...AIRPLUS, parts: [["左耳", 62], ["右耳", 58]] },
    low: { ...AIRPLUS, parts: [["左耳", 62], ["右耳", 15]] },
    silent: { ...AIRPLUS, parts: [] },
    empty: null,
  };
  const OTHER = { name: "iKF-R1", address: "6A:7B:8C:9D:0E:1F", last: "12月3日 21:14" };
  const DEFAULTS = { tray: "percent", source: "lowest", lang: "system", device: "auto", interval: 5, threshold: 20, notify: true, login: true, openAtStart: true, audioOnly: true };
  const SET = { ...DEFAULTS };
  const SOURCE_NAME = { lowest: "最低的", left: "左耳", right: "右耳", average: "平均" };
  const SEG_LABEL = { tray: "托盘图标样式", source: "显示哪块电量", interval: "刷新间隔", threshold: "低电量提醒线", theme: "外观", lang: "界面语言" };
  const NAV = [["home", "首页", "home"], ["devices", "设备", "devices"], ["settings", "设置", "settings"]];
  const SPRING = "cubic-bezier(0.34, 1.28, 0.64, 1)";
  const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)";
  const state = { p: "home", s: "normal", glass: true, motion: true, theme: "system" };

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
  /** 托盘图标此刻显示的电量，跟“显示哪块电量”的设置走。 */
  function trayLevel() {
    const d = device();
    if (!d || !d.parts.length) return null;
    const byName = Object.fromEntries(d.parts);
    if (SET.source === "left") return byName["左耳"];
    if (SET.source === "right") return byName["右耳"];
    if (SET.source === "case") return byName["充电盒"];
    if (SET.source === "average") return Math.round(d.parts.reduce((sum, [, level]) => sum + level, 0) / d.parts.length);
    return Math.min(...d.parts.map(([, level]) => level));
  }
  /** 托盘图标此刻的状态：有读数、连着但没有读数、没有连接。 */
  function trayKind() {
    const d = device();
    return !d ? "away" : d.parts.length ? "level" : "unknown";
  }
  /** 这台耳机的连接状态，和它用的那种颜色。 */
  function link() {
    const d = device();
    if (!d) return { tone: "none", text: "没有连接的耳机" };
    return d.parts.length ? { tone: "ok", text: "已连接" } : { tone: "warn", text: "已连接，等待电量" };
  }
  /** 状态的写法：一枚圆点加一句文字。 */
  const status = (piece) => `<span class="status s-${piece.tone}"><i class="dot"></i>${piece.text}</span>`;
  const plug = (connected) => ({ tone: connected ? "ok" : "none", text: connected ? "已连接" : "未连接" });

  // ============ 托盘图标（16 × 16 的矢量图） ============
  function trayIcon(name, level, kind = "level", size = 16) {
    const red = kind === "level" && isLow(level) ? " red" : "";
    const shape = `style="width:${size}px;height:${size}px" aria-hidden="true"`;
    const head = '<circle cx="7.3" cy="6.1" r="4.5" fill="currentColor"/><circle cx="6.8" cy="5.5" r="1.6" class="knob"/><rect x="8.5" y="9.2" width="2.7" height="5.2" rx="1.35" fill="currentColor"/>';
    let body = "";
    if (kind === "away") body = `<g opacity="0.42">${head}</g>`;
    else if (kind === "unknown") body = `${head}<circle cx="13.3" cy="3.2" r="1.7" fill="none" stroke="currentColor" stroke-width="1.2"/>`;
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
  };
  const icon = (name, size = 16) => `<svg class="i" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[name]}</svg>`;
  const MARK = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7.3" cy="6.1" r="4.5" fill="currentColor"/><circle cx="6.8" cy="5.5" r="1.6" fill="var(--ink)"/><rect x="8.5" y="9.2" width="2.7" height="5.2" rx="1.35" fill="currentColor"/></svg>';
  /** 一段文字的格子：选中时换成中等字重，宽度不变。 */
  const lab = (text) => `<span class="lab"><span class="show">${text}</span><span class="b" aria-hidden="true">${text}</span></span>`;
  /** 各档电量的样子，排成一列：偏高、偏低、提醒线、连着没读数、没连接。 */
  function samples() {
    const cols = [{ label: "80%", level: 80, kind: "level" }, { label: "30%", level: 30, kind: "level" }];
    if (SET.threshold > 0) cols.push({ label: `${SET.threshold}% 变红`, level: SET.threshold, kind: "level" });
    return [...cols, { label: "连着，没读数", level: null, kind: "unknown" }, { label: "未连接", level: null, kind: "away" }];
  }

  // ============ 外框 ============
  function shell(content) {
    const d = device();
    const nav = NAV.map(([id, label, ico]) => `<button type="button" class="navitem${state.p === id ? " sel" : ""}" data-nav="${id}"${state.p === id ? ' aria-current="page"' : ""}>${icon(ico)}${lab(label)}</button>`).join("");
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
          <nav class="nav" aria-label="页面"><span class="lens" data-flip="lens"></span>${nav}</nav>
          <div class="device">
            <div class="top">${status(link())}<button type="button" class="btn icon" data-act="refresh" aria-label="立即读取" title="立即读取">${icon("refresh", 15)}</button></div>
            ${d ? `<p class="name">${d.name}</p>${detail}` : detail}
          </div>
        </aside>
        <section class="page" id="page" aria-label="内容"><div class="content" id="content">${content}</div></section>
      </div>`;
  }

  // 圆环里的图形是 teenyicons 的 airpods（MIT）：左耳、右耳各一个路径，画在 15 × 15 的画布上。
  const BUDS = { left: "M7 3.50001C7 1.60628 5.34025 0.141084 3.46115 0.375972L3.14071 0.416027C2.59386 0.484383 2.07432 0.694263 1.63344 1.02492L0 2.25001V4.75001L1.63344 5.97509C2.07432 6.30575 2.59386 6.51563 3.14071 6.58399L3.46115 6.62404C3.64326 6.64681 3.82332 6.6536 4 6.64559V15H7V3.50001ZM4 4H2V3H4V4Z", right: "M8 3.50001C8 1.60628 9.65975 0.141084 11.5389 0.375972L11.8593 0.416027C12.4061 0.484383 12.9257 0.694263 13.3666 1.02492L15 2.25001V4.75001L13.3666 5.97509C12.9257 6.30575 12.4061 6.51563 11.8593 6.58399L11.5389 6.62404C11.3567 6.64681 11.1767 6.6536 11 6.64559V15H8V3.50001ZM11 4H13V3H11V4Z" };
  /** 88 × 88 的圆环：一圈轨道，一段从十二点顺时针的弧，电量占几成弧就走几成，端点是圆的。环下是名字、读数和一句状态。 */
  function ring(label, level) {
    const tone = stateOf(level);
    const share = tone === "none" ? 0 : level / 100;
    const around = 2 * Math.PI * 39.5;
    const side = label === "右耳" ? "right" : "left";
    const tag = tone === "bad" ? "低于提醒线" : tone === "warn" ? "偏低" : "";
    return `<div class="ring ${tone}"><span class="disc"><svg viewBox="0 0 88 88" aria-hidden="true"><circle class="track" cx="44" cy="44" r="39.5"/><circle class="arc" cx="44" cy="44" r="39.5" style="stroke-dasharray:${(share * around).toFixed(2)} ${around.toFixed(2)}"/></svg><svg class="earmark" viewBox="${side === "left" ? "-4 0 15 15" : "4 0 15 15"}" aria-hidden="true"><path fill-rule="evenodd" d="${BUDS[side]}"/></svg></span><span class="name">${label}</span><b>${tone === "none" ? "–" : `${level}%`}</b><span class="tag">${tag}</span></div>`;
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
    const live = d ? `<tr><td>${d.name}<span class="sub mono">${d.address}</span></td><td>${status(d.parts.length ? plug(true) : { tone: "warn", text: "已连接，等待电量" })}</td><td>${charge || '<span class="sub">还没有电量读数</span>'}</td><td class="num">现在</td></tr>` : "";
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
      return `<button type="button" class="${on ? "sel" : ""}" aria-pressed="${on}" data-val="${value}">${ico ? trayIcon(ico, 62) : ""}${lab(label)}</button>`;
    }).join("");
    return `<div class="seg" data-key="${key}" data-flip="seg:${key}" role="group" aria-label="${SEG_LABEL[key] || key}"><span class="thumb"></span>${buttons}</div>`;
  }
  const sw = (key, label) => `<button type="button" class="switch" role="switch" aria-checked="${SET[key]}" aria-label="${label}" data-toggle="${key}"></button>`;
  function settings() {
    const cols = samples();
    const cell = (dark, col) => `<span class="head"><span class="strip ${dark ? "dark" : "light"}">${trayIcon(SET.tray, col.level, col.kind)}</span></span>`;
    const devices_ = [["auto", "自动（当前连着的那台）"], ["AirPlus Pro", "AirPlus Pro"], ["iKF-R1", "iKF-R1"]].map(([value, label]) => `<option value="${value}"${SET.device === value ? " selected" : ""}>${label}</option>`).join("");
    return `<h1>设置</h1>
      <p class="lede">改动立即生效并保存。</p>
      <div class="section"><h2>托盘图标</h2><div class="rows">
        <div class="row wide"><div class="text"><b>深色和浅色任务栏上各档电量的样子</b><span>现在显示的是${SOURCE_NAME[SET.source]}那一块。</span></div>
          <div class="preview"><span class="head"></span>${cols.map((col) => `<span class="head">${col.label}</span>`).join("")}<span class="head">深色任务栏</span>${cols.map((col) => cell(true, col)).join("")}<span class="head">浅色任务栏</span>${cols.map((col) => cell(false, col)).join("")}</div></div>
        <div class="row"><div class="text"><b>样式</b></div><div class="control">${seg("tray", [["percent", "百分比", "percent"], ["bar", "电量条", "bar"], ["signal", "信号塔", "signal"]])}</div></div>
        <div class="row"><div class="text"><b>显示哪块电量</b></div><div class="control">${seg("source", [["lowest", "最低的"], ["left", "左耳"], ["right", "右耳"], ["average", "平均"]])}</div></div>
        <div class="row"><div class="text"><b>跟随的设备</b><span>选“自动”时，是当前连着、会上报电量的那一台。</span></div>
          <div class="control"><div class="select"><select aria-label="跟随的设备" data-set="device">${devices_}</select>${icon("chevron")}</div></div></div>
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
        <div class="row"><div class="text"><b>界面动效</b><span>换页和选项滑动时的短过渡；关闭后完全静止。</span></div><div class="control"><button type="button" class="switch" role="switch" aria-checked="${state.motion}" aria-label="界面动效" data-toggle="motion"></button></div></div>
      </div></div>
      <div class="section"><h2>启动</h2><div class="rows">
        <div class="row"><div class="text"><b>开机自动启动</b></div><div class="control">${sw("login", "开机自动启动")}</div></div>
        <div class="row"><div class="text"><b>启动时打开窗口</b><span>关掉后，启动时只出现在托盘里。</span></div><div class="control">${sw("openAtStart", "启动时打开窗口")}</div></div>
        <div class="row"><div class="text"><b>恢复默认设置</b></div><div class="control"><button type="button" class="btn small" data-act="reset">恢复默认</button></div></div>
      </div></div>
      <p class="foot">EarBuddy ${VERSION} · <a href="${REPO}" target="_blank" rel="noopener noreferrer">GitHub 仓库 ↗</a> · MIT 许可</p>`;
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

  // ============ 渲染和动效 ============
  /** 把会移动的两样东西（侧栏的透镜、分段控件的拇指）放到选中的那一项上；有旧位置时用一条弹簧滑过去。 */
  function place(animate) {
    const move = animate && state.motion;
    win.querySelectorAll(".seg").forEach((piece) => {
      const thumb = piece.querySelector(".thumb");
      const chosen = piece.querySelector('[aria-pressed="true"]');
      if (!thumb || !chosen) return;
      const old = before.get(piece.dataset.flip);
      thumb.style.width = chosen.offsetWidth + "px";
      thumb.style.transform = `translateX(${chosen.offsetLeft}px)`;
      if (move && old) thumb.animate([{ transform: old.t, width: old.w + "px" }, { transform: thumb.style.transform, width: thumb.style.width }], { duration: 520, easing: SPRING });
    });
    const lens = win.querySelector(".lens");
    const current = win.querySelector('.nav [aria-current="page"]');
    if (!lens || !current) return;
    const old = before.get("lens");
    lens.style.height = current.offsetHeight + "px";
    lens.style.transform = `translate(${current.offsetLeft}px, ${current.offsetTop}px)`;
    if (move && old) lens.animate([{ transform: old.t, height: old.h + "px" }, { transform: lens.style.transform, height: lens.style.height }], { duration: 520, easing: SPRING });
  }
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
    // 记下会移动的东西现在在哪。
    before.clear();
    win.querySelectorAll("[data-flip]").forEach((el) => before.set(el.dataset.flip, { t: el.style.transform, w: el.offsetWidth, h: el.offsetHeight }));
    shownPage = state.p;
    root.dataset.mode = mode();
    root.dataset.motion = state.motion ? "on" : "off";
    root.style.setProperty("--wall", wall(mode() === "dark"));
    win.className = "window " + (state.glass ? "glass" : "solid");
    win.innerHTML = shell(PAGES[state.p]());
    win.querySelector(".page").scrollTop = stick;
    syncBar();
    requestAnimationFrame(() => {
      place(animate);
      crossfade(ghost);
    });
  }

  // ============ 看图用的那一排 ============
  const BAR = [
    ["页面", "p", [["home", "首页"], ["devices", "设备"], ["settings", "设置"]]],
    ["数据", "s", [["normal", "正常"], ["low", "低电量"], ["silent", "不报电量"], ["empty", "没有设备"]]],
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
    }
  }

  // ============ 事件 ============
  document.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const barToggle = target.closest(".bar [data-bar]");
    if (barToggle) {
      const key = barToggle.dataset.bar;
      state[key] = key === "glass" || key === "motion" ? barToggle.dataset.v === "1" : barToggle.dataset.v;
      render();
      return;
    }
    const nav = target.closest("[data-nav]");
    if (nav) {
      state.p = nav.dataset.nav;
      render();
      return;
    }
    const segButton = target.closest(".seg [data-val]");
    if (segButton) {
      const key = segButton.closest(".seg").dataset.key;
      const raw = segButton.dataset.val;
      if (key === "theme") state.theme = raw;
      else SET[key] = /^\d+$/.test(raw) ? Number(raw) : raw;
      render();
      return;
    }
    const toggle = target.closest("[data-toggle]");
    if (toggle) {
      const key = toggle.dataset.toggle;
      if (key === "motion") state.motion = !state.motion;
      else SET[key] = !SET[key];
      render();
      return;
    }
    const act = target.closest("[data-act]");
    if (act) doAct(act);
  });
  document.addEventListener("change", (event) => {
    const pick = event.target instanceof Element ? event.target.closest("select[data-set]") : null;
    if (!pick) return;
    SET[pick.dataset.set] = pick.value;
    render();
  });

  // ============ 启动：地址栏 ?p=home&s=normal&bar=0&glass=0&motion=0&theme=dark ============
  const params = new URLSearchParams(location.search);
  if (PAGES[params.get("p")]) state.p = params.get("p");
  if (params.get("s") in SAMPLES) state.s = params.get("s");
  if (params.has("glass")) state.glass = params.get("glass") !== "0";
  if (params.has("motion")) state.motion = params.get("motion") !== "0";
  if (["system", "light", "dark"].includes(params.get("theme"))) state.theme = params.get("theme");
  if (params.get("bar") === "0") bar.classList.add("off");
  buildBar();
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    if (state.theme === "system") render(false);
  });
  render(false);
  document.fonts.ready.then(() => place(false));
})();
