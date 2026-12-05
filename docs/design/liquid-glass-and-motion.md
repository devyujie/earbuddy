# Liquid Glass 与动效在 EarBuddy 里的取值

这份文档记录界面设计稿（[`design/ui-sketch.html`](../../design/ui-sketch.html)）里玻璃材质和动效用的数值，以及每个数值的出处。实现界面时以这里为准；要改数值，先改设计稿和这份文档，再改代码。

## 两套规范怎么分工

界面同时用到两份规范，各管一层。

| 层 | 规范 | 放在哪 |
| --- | --- | --- |
| 侧栏的卡片、透镜、按钮、分段控件、下拉、开关、弹窗 | Liquid Glass，做法和取值照 [Liquid Glass UI](https://liquidglass.onemorethink.dev/docs) | [`.agents/skills/liquid-glass-ui`](../../.agents/skills/liquid-glass-ui/SKILL.md) |
| 内容区：版式、字体、间距、单色配色、表格 | Vercel 设计规范 | [vercel-design.md](vercel-design.md) |
| 换页、切换、读数变化时的过渡 | 动效只在说明一次变化时出现 | [`.agents/skills`](../../.agents/skills) 下的动效 skill |

Vercel 的规范反对玻璃效果和胶囊按钮。EarBuddy 把玻璃限制在窗体和控件上，内容区保持实底、单色、靠排版和间距分层。设计稿顶部的“材质”切到“纯色”，看到的就是全部按 Vercel 规范的那一版。

Liquid Glass UI 是一套 React 控件，用 WebGL 重画并折弯玻璃背后的画面。EarBuddy 用 nsh 画，只取它的材质、尺寸和动作；折射另想办法，见“透镜”一节。

## 窗体的结构

- 窗口本身是 Windows 11 的云母或亚克力材质，由 nsh 的 `backdrop` 窗口属性提供。Windows 10 上没有这层材质，退回纯色；内容区不依赖它。
- 侧栏是一块着色更深的玻璃，宽 208 像素，左右下三边离窗口边缘 8 像素，文字直接落在上面。选中那一行是一枚会走的透镜。
- 内容区是一张实底的纸，圆角 8 像素，自己滚动。浅色 `rgb(255 255 255 / 0.84)`，深色 `rgb(6 6 6 / 0.84)`。

文字只有两级颜色，照 Vercel 规范的两种文字色。按变量算出的对比度（纸面下面取设计稿壁纸里最深的那一种颜色）：

| 文字 | 浅色 | 深色 | WCAG AA 的要求 |
| --- | --- | --- | --- |
| 主文字 `#171717` / `#EDEDED` | 不低于 14 比 1 | 不低于 16 比 1 | 4.5 比 1 |
| 次要文字 `#4D4D4D` / `#A1A1A1` | 不低于 6.7 比 1 | 不低于 7.4 比 1 | 4.5 比 1 |
| 红色提醒 `#C81E1E` / `#FF6B6B` | 不低于 4.5 比 1 | 不低于 6.9 比 1 | 4.5 比 1 |
| 提醒虚线 `#7A7A7A` | 不低于 3.3 比 1 | 不低于 4.1 比 1 | 3 比 1 |

## 三种玻璃

| 玻璃 | 用在哪 | 画法 | 出处 |
| --- | --- | --- | --- |
| 清玻璃 | 透镜（走的途中）、按钮 | 磨砂 3 像素，颜色提鲜 1.4 倍；一层着色（按钮 60%，透镜更淡）；左上两缘一圈光，右下两缘一圈暗；半像素描边；一点投影 | [/docs/tabs](https://liquidglass.onemorethink.dev/docs/tabs)、[/docs/button](https://liquidglass.onemorethink.dev/docs/button) |
| 磨砂面 | 侧栏底部的设备卡 | 磨砂 3 像素，颜色提鲜 1.5 倍；着色：浅色 85% 白，深色 62% 深灰；浅色不描边，深色一圈白细线；只有一片软投影。指针放上去不鼓起 | [/docs/card](https://liquidglass.onemorethink.dev/docs/card) |
| 盖在页面上的面 | 下拉的列表、弹窗 | 磨砂 10 像素，着色 60%（浅色是白，深色是黑）；一圈细线，一片软投影。弹窗出现时页面暗下 30% | [/docs/select](https://liquidglass.onemorethink.dev/docs/select)、[/docs/dialog](https://liquidglass.onemorethink.dev/docs/dialog) |

和参考不一样的地方，各一句：

- 颜色只给状态（已连接、偏低、低于提醒线）。开关打开时的轨道用状态绿 `#34C759` / `#30D158`，不用参考默认的 `#3291FF`。
- 控件都用各自的中号：按钮高 32，分段控件高 32，开关轨道高 28。28 的小按钮和方形图标按钮是 EarBuddy 自己的档位，设置行里放得下。
- 弹窗宽 520 像素、内边距 20、圆角 18；卡片圆角 12。EarBuddy 的窗口（1040 × 720）比网页小。
- 参考的下拉有两档速度，快的一档展开 250 毫秒、收起 200 毫秒，默认的一档只说是“玻璃被做出来时的速度”。EarBuddy 的下拉展开 0.42 秒、收起 0.26 秒。
- 参考的玻璃靠折弯背后的画面出彩，EarBuddy 的控件大多落在实底的纸面上，背后只有系统材质。所以清玻璃按钮的描边比参考清楚一点，透镜的折射画在它盖住的文字上。

## 颜色变量

两套外观。窗体和内容区：

| 变量 | 用途 | 浅色 | 深色 |
| --- | --- | --- | --- |
| `--lg-glass` | 窗口着色 | `rgb(255 255 255 / 0.52)` | `rgb(30 30 33 / 0.6)` |
| `--lg-sidebar-glass` | 侧栏着色 | `rgb(227 226 225 / 0.55)` | `rgb(14 14 16 / 0.6)` |
| `--lg-edge` | 玻璃的半像素描边 | `rgb(0 0 0 / 0.08)` | `rgb(255 255 255 / 0.08)` |
| `--lg-edge-strong` | 窗口外圈的描边 | `rgb(0 0 0 / 0.16)` | `rgb(255 255 255 / 0.18)` |
| `--lg-drop` | 投影 | `rgb(0 0 0 / 0.06)` | `transparent` |
| `--lg-rim` | 侧栏上缘的高光 | `rgb(255 255 255 / 0.5)` | `rgb(255 255 255 / 0.16)` |
| `--pane` | 内容区的纸 | `rgb(255 255 255 / 0.84)` | `rgb(6 6 6 / 0.84)` |
| `--halo` | 窗口上缘的高光 | `rgb(255 255 255 / 0.7)` | `rgb(255 255 255 / 0.16)` |
| `--window-ring` | 窗口外面的一圈 | `rgb(0 0 0 / 0.1)` | `rgb(0 0 0 / 0.5)` |

控件：

| 变量 | 用途 | 浅色 | 深色 |
| --- | --- | --- | --- |
| `--lens-pill` | 透镜停下时的药丸 | `#ffffff` | `#404040` |
| `--lens-pill-line` | 药丸的描边，开关轨道的描边 | `rgb(0 0 0 / 0.07)` | `rgb(255 255 255 / 0.08)` |
| `--lens-pill-shade` | 药丸和按钮的近投影 | `rgb(0 0 0 / 0.14)` | `rgb(0 0 0 / 0.45)` |
| `--lens-clear` | 透镜途中的着色 | `rgb(255 255 255 / 0.3)` | `rgb(255 255 255 / 0.1)` |
| `--lens-hi` | 玻璃左缘、上缘的光 | `rgb(255 255 255 / 0.9)` | `rgb(255 255 255 / 0.34)` |
| `--lens-lo` | 玻璃右缘、下缘的暗 | `rgb(0 0 0 / 0.06)` | `rgb(0 0 0 / 0.3)` |
| `--lens-line` | 玻璃的半像素描边 | `rgb(0 0 0 / 0.1)` | `rgb(255 255 255 / 0.14)` |
| `--lens-shade` | 玻璃的远投影 | `rgb(0 0 0 / 0.2)` | `rgb(0 0 0 / 0.55)` |
| `--btn-glass` | 按钮的着色 | `rgb(255 255 255 / 0.6)` | `rgb(64 64 68 / 0.55)` |
| `--seg-track` | 分段控件的轨道，下拉选项悬停时的底色 | `rgb(118 118 128 / 0.1)` | `rgb(255 255 255 / 0.07)` |
| `--sw-off` | 开关关着时的轨道 | `rgb(120 120 128 / 0.26)` | `rgb(120 120 128 / 0.36)` |
| `--knob-live` | 开关的钮途中的着色 | `rgb(255 255 255 / 0.5)` | `rgb(255 255 255 / 0.26)` |
| `--surf-tint` | 下拉的列表、弹窗 | `rgb(255 255 255 / 0.6)` | `rgb(0 0 0 / 0.6)` |
| `--surf-line` | 列表和弹窗的一圈线 | `rgb(0 0 0 / 0.1)` | `rgb(255 255 255 / 0.12)` |
| `--card-tint` | 设备卡 | `rgb(255 255 255 / 0.85)` | `rgb(28 28 30 / 0.62)` |
| `--card-line` | 设备卡的一圈线 | `transparent` | `rgb(255 255 255 / 0.1)` |
| `--card-shade` | 设备卡的投影 | `rgb(0 0 0 / 0.1)` | `rgb(0 0 0 / 0.4)` |

状态色（`--ok-mark`、`--warn-mark`、`--bad-mark` 和它们的文字色）和实心按钮的 `--fill`、`--fill-ink`、`--fill-edge`、`--fill-halo` 是 Vercel 规范那一套的，记在 [vercel-design.md](vercel-design.md)。开关打开时的轨道用 `--ok-fill`：浅色 `#34C759`，深色 `#30D158`。

## 透镜

侧栏选中的那一行、分段控件选中的那一段，是一枚会走的玻璃透镜。

- **停下时**是一枚平的药丸：`--lens-pill`，半像素描边 `--lens-pill-line`，一点投影 `--lens-pill-shade`。侧栏的圆角 8 像素，分段控件是整圆。
- **走动时**药丸隐去，玻璃显出来：磨砂 `blur(3px) saturate(1.4) brightness(1.04)`，着色 `--lens-clear`，描边和四缘的光暗，两道投影（`0 2px 5px` 和 `0 10px 24px -10px`，都是 `--lens-shade`），一道从左上到右下的高光 `linear-gradient(135deg, var(--lens-hi), transparent 30%, transparent 70%, var(--lens-lo))`，浓度七成。
- **折射**画在透镜盖住的文字上。Windows 上 nsh 没有让背后画面位移的滤镜，也不画遮罩，所以透镜排在文字的下面，文字盖在玻璃上始终清楚。设透镜沿走的轴盖住某一行的比例是 *c*，玻璃亮着的程度是 *l*（0 是药丸，1 是玻璃）：

  | 量 | 值 |
  | --- | --- |
  | 文字的位移 | 0.1 × （文字中心 − 透镜中心）× *c* × *l*，挪向透镜中心 |
  | 文字的缩放 | 1 + 0.1 × *c* × *l* |
  | 文字的颜色 | 走动时按 *c* 从没选中的颜色过渡到选中的颜色 |

  盖住一半的行，文字挪一半、放大一半、颜色在两种之间。透镜落回药丸时 *l* 归零，文字回到原样；到站那一行的 *c* 是 1，颜色已经是选中的。
- **按住**时玻璃从按下的地方胀开：宽 1.05 倍、高 1.12 倍，追着指针沿走的轴移动，不出界。松手时指针下是哪一项，透镜就落到哪一项，那就是选中的；落在外面，回到原来选中的那一项。

设计稿里的层：

```css
.lens { position: absolute; left: 0; top: 0; overflow: hidden; pointer-events: none; }
.lens > span { position: absolute; inset: 0; border-radius: inherit; }
.lens > .pill  { background: var(--lens-pill); opacity: calc(1 - var(--live)); }
.lens > .frost { backdrop-filter: blur(3px) saturate(1.4) brightness(1.04); opacity: var(--live); }
.lens > .tint  { background: var(--lens-clear); opacity: var(--live); }
.lens > .edge  { opacity: var(--live); box-shadow:
  inset 0 0 0 0.5px var(--lens-line), inset 1.5px 0 0 -1px var(--lens-hi), inset 0 1px 0 var(--lens-hi),
  inset -1.5px 0 0 -1px var(--lens-lo), inset 0 -1px 0 var(--lens-lo), 0 2px 5px var(--lens-shade), 0 10px 24px -10px var(--lens-shade); }
.opt > .bend { transform: translate(var(--bx), var(--by)) scale(var(--bs)); }  /* 颜色按 --bc 混两种文字色 */
```

`--live` 就是 *l*，`--bc` 是 *c*，`--bx`、`--by`、`--bs` 是位移和缩放，每一帧由弹簧算出来写上去。

## 按钮

```css
.btn {
  height: 32px; padding: 0 14px; border-radius: 999px; font-size: 13px; line-height: 18px; font-weight: 500;
  background: var(--btn-glass); backdrop-filter: blur(3px) saturate(1.4);
  box-shadow:
    inset 0 0 0 0.5px var(--lens-line), inset 0 0.5px 0 var(--lens-hi), inset 0 -1px 0 var(--lens-lo),
    0 1px 2px var(--lens-pill-shade), 0 6px 16px -10px var(--lens-shade);
}
.btn:hover  { --s: 1.05; }   /* 远投影换成 0 12px 24px -10px */
.btn:active { --s: 0.96; }
.btn.small  { height: 28px; padding: 0 12px; }
.btn.icon   { width: 28px; height: 28px; padding: 0; }
.btn.filled { color: var(--fill-ink); background: var(--fill); backdrop-filter: none;
  box-shadow: inset 0 0 0 0.5px var(--fill-edge), inset 0 0.5px 0 var(--fill-halo), 0 1px 3px var(--lens-pill-shade); }
```

一个视图里只放一枚实心按钮，留给主操作，其余都是清玻璃。

指针按住一个清玻璃按钮拖动，它会跟着走，像隔着一段橡皮筋：最多跟出去 9 像素（拖到 28 像素时拉满）；顺着拖动的方向拉长到 1.24 倍、横着收细到 0.85 倍。形变合成在一个 `transform` 里：先转到拖动的方向，沿着它拉长、横着收细，再转回来。松手时去掉这几项，由弹簧荡回来。在按钮外面松开不算点击。实心按钮不拉。

## 分段控件

```css
.seg { height: 32px; padding: 2px; border-radius: 999px; background: var(--seg-track); }
.seg .opt { height: 28px; padding: 0 10px; font-size: 13px; line-height: 18px; }
```

选项两到五个，横排；选中的那段是一枚透镜。选项里的图标 14 像素。没选中的文字是次要文字色，悬停和选中是主文字色。

## 下拉

- 发端是一枚清玻璃按钮，右边一枚向下的箭头，展开时转过 180 度（0.3 秒）。
- 列表在按钮下方，和按钮之间留 12 像素给细颈；圆角 14，内边距 4；选项内边距 `6px 10px`、圆角 9，选中的加粗 500，悬停的底色是 `--seg-track`。
- 细颈 12 × 12，和列表同色。

展开时列表从整个按钮里鼓出来（起点是 `scale(0.74, 0.06)`），冲到 1.05 × 1.1 再落定；细颈先拉满、再收细到一成、断开；按钮跟着顿一下（按下 1 像素、缩到 0.985 × 0.94，再弹起）；选项从 0.12 秒起相隔 30 毫秒、各自向上 4 像素淡入到齐。收起是倒着放一遍，更快。

## 开关

轨道 46 × 28，圆角整圆；关着是 `--sw-off`，打开是 `--ok-fill`，颜色 0.25 秒渐变；轨道一圈半像素的 `--lens-pill-line`。钮 22，离轨道边 3，走 18。

钮在途中胀成一枚透明的透镜：放大的倍数是 `1 + 0.55 × mid`，着色的程度是 `mid`，`mid = (4p(1 − p))^0.8`，*p* 是走过的比例，两头是 0、中间是 1。透镜最大 1.55 倍，是参考的 `lensScale`。途中的钮是清玻璃：着色 `--knob-live`，磨砂 2 像素，描边和上下缘的光暗，一片投影。按住钮拖动它跟着指针走，松手落向近的那一头。

## 弹窗

页面暗下 30% 并等着；中间升起一块盖在页面上的面（见“三种玻璃”），圆角 18，宽 520 像素，内边距 20，里面的文字和按钮照常。标题在一行的左边，右边是关闭用的图标按钮（28 的那一档）。关闭比打开快。

## 设备卡

侧栏底部连着的那台耳机：名字、连接状态、电量。一块磨砂面卡片（见“三种玻璃”），圆角 12，内边距 `12px 10px 10px`。第一行是连接状态和“立即读取”的图标按钮；下面是名字，再下面是电量的小字。没有连着的耳机时，第一行照旧，下面只有一句说明。

## 动效

动效只在说明一次变化时出现。弹簧由两个数定下来：响应时间（一整个自由的周期，秒）和阻尼比（1 刚好不荡，0.42 冲过两成多再荡回来）。CSS 里用的弹簧写成 `linear()`：鼓起 `--ease-swell`（0.42 秒、阻尼比 0.42，走 0.85 秒），落定 `--ease-settle`（0.45 秒、0.7，走 0.75 秒），胶一样荡回来 `--ease-gel`（0.55 秒、0.34，走 1.3 秒），柔和 `--ease-soft`（0.36 秒、0.92，走 0.6 秒）。

| 变化 | 动效 | 弹簧（响应时间，阻尼比） | 出处 |
| --- | --- | --- | --- |
| 透镜换一项 | 从上一项荡到新项，动身时顺着走的方向胀 14%、横着收 6%；途中是清玻璃，落定回药丸 | 位置和大小（0.42 秒，0.72）；胀缩（0.5 秒，0.5）；药丸与玻璃的切换（0.28 秒，1） | [/docs/tabs](https://liquidglass.onemorethink.dev/docs/tabs) |
| 按住透镜 | 玻璃胀开、追着指针 | 同上 | 同上 |
| 清玻璃按钮 | 悬停鼓到 1.05，按下缩到 0.96 | `--ease-swell` | [/docs/button](https://liquidglass.onemorethink.dev/docs/button) |
| 拖动清玻璃按钮 | 拉长、跟走；松手荡回来 | `--ease-gel` | 同上 |
| 开关 | 钮胀成透镜走过去，过一点头再落定 | 钮（0.45 秒，0.62）；轨道颜色 `--ease-soft` 走 0.25 秒 | [/docs/switch](https://liquidglass.onemorethink.dev/docs/switch) |
| 下拉展开、收起 | 列表鼓出来，细颈拉长再断开，按钮顿一下，选项依次到齐；收起倒放 | 鼓出 0.42 秒 `--ease-settle`；选项 0.26 秒 `--ease-settle`，相隔 30 毫秒；收起 0.26 秒 `--ease-soft` | [/docs/select](https://liquidglass.onemorethink.dev/docs/select) |
| 弹窗打开 | 页面暗下；面板从 0.92 淡入、放大，过一点头再落定。只淡入和放大，不滑动 | 面板 0.48 秒 `--ease-settle`；页面 0.2 秒 | [/docs/dialog](https://liquidglass.onemorethink.dev/docs/dialog) |
| 弹窗关闭 | 面板缩到 0.96 淡出，页面亮回来 | 0.2 秒 | 同上 |
| 换页 | 旧的一页留在原地淡出，新的一页同时淡入；两层之间纸面始终有内容 | 淡出 160 毫秒 ease-in，淡入 300 毫秒 `cubic-bezier(0.22, 1, 0.36, 1)` | — |
| 折叠块展开 | 箭头转过 90 度 | 300 毫秒 `cubic-bezier(0.34, 1.28, 0.64, 1)` | — |
| 电量读数变化 | 圆环上的弧直接换成新的长度 | — | — |
| 右键菜单 | 系统托盘菜单，系统自己的出现方式 | — | — |

弹簧逐帧算，只在有东西在动的时候跑：位置与目标差不到 0.35 像素、速度低于每秒 24 像素时算停下，停下前把误差抹平。

没做的：悬停位移、自动播放的装饰动画、滚动入场、视差、电量圆环的过渡。电量几分钟才变一个百分点。系统要求减少动态效果时（Windows 的“动画效果”设置关着，`reduceMotion()` 读得到），上表的动效全部改成直接到位；透镜和按钮跟着指针走不算动效，照常有。

## 在 nsh 里

- **窗体材质**。nsh 的 `window` 对应 Mica，`sidebar` 对应 Mica Alt，`popover` 和 `hud` 对应 Acrylic。EarBuddy 用 `popover`，窗口同时设 `transparent` 和 `backdrop`。这在 Windows 11 22H2（内部版本 22621）及以上才有；`platform.version` 在 Windows 上只给出 `"10.0"`，内部版本号由 Rust 模块读（`System.windowsBuild()`，走 `RtlGetVersion`），22621 以下窗口是不透明的纯色版。
- **材质由系统画在整个窗口后面**，窗体和侧栏没有逐控件的模糊。透镜、按钮、下拉的列表和弹窗各自的 `backdropFilter` 只接受 `blur()`、`brightness()`、`saturate()`，磨砂就靠它。
- **`maskImage` 在 Windows 上不画，`clipPath` 只有 `inset()`**。透镜因此排在文字下面，折射画在文字自己身上（见“透镜”）。
- **能过渡的属性**。`transitionProperty` 只接受 `opacity`、`transform`、`translate`、`rotate`、`scale`、颜色、`box-shadow`、`clip-path`、`mask-image`。宽度和位置不在其中，写进去会被忽略并在日志里警告，所以透镜的大小用缩放表示。
- **弹簧**用 `createMotion()` 建出的 motion 的 `play({ keyframes }, { spring })` 跑，通道有 `translateX`、`translateY`、`rotate`、`scaleX`、`scaleY`、`opacity`；每条通道从中断的地方带着速度走向新的目标，用户要求减少动态效果时直接落在终点。弹簧要的是刚度、阻尼、质量，由响应时间 *t* 和阻尼比 ζ 换算（质量取 1）：ω₀ = 2π / *t*，刚度 = ω₀²，阻尼 = 2ζ·ω₀。
- **跟着透镜变的量**（每行文字的位移、缩放和颜色）用 `createAnimatedValue()` 建出动画值，绑到 `translate`、`scale` 和文字的 `color` 上，由透镜每帧的位置算出来。
- **圆角**写在 `style` 的 `borderRadius` 里；同类名的圆角可能被组件自带的类盖过。
- **字体没有随安装包携带**：英文用系统的 Segoe UI，中文回落到微软雅黑，字重只有 400 和 500。
