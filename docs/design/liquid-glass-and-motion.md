# Liquid Glass 与动效在 EarBuddy 里的取值

这份文档记录界面设计稿（[`design/ui-sketch.html`](../../design/ui-sketch.html)）里玻璃材质和动效用的数值，以及每个数值的出处。实现界面时以这里为准；要改数值，先改设计稿和这份文档，再改代码。

## 两套规范怎么分工

界面同时用到两份规范，各管一层。

| 层 | 规范 | 放在哪 |
| --- | --- | --- |
| 窗体、侧栏、按钮、分段控件、开关 | 苹果 Liquid Glass，取值照 Glisse 的实现 | [`.agents/skills/glisse`](../../.agents/skills/glisse/SKILL.md) |
| 内容区：版式、字体、间距、单色配色、表格 | Vercel 设计规范 | [vercel-design.md](vercel-design.md) |
| 换页、切换、读数变化时的过渡 | 动效只在说明一次变化时出现 | [`.agents/skills`](../../.agents/skills) 下的动效 skill |

Vercel 的规范反对玻璃效果和胶囊按钮。EarBuddy 的处理是把玻璃限制在窗体和控件上，内容区保持实底、单色、靠排版和间距分层。设计稿顶部的“材质”切到“纯色”，看到的就是全部按 Vercel 规范的那一版。

## 窗体的结构

- 窗口本身是 Windows 11 的云母或亚克力材质，由 nsh 的 `backdrop` 窗口属性提供。Windows 10 上没有这层材质，退回纯色；内容区不依赖它。
- 侧栏是一块固定不动的、更深的玻璃，宽 208 像素，左右下三边离窗口边缘 8 像素。选中那一行是一枚会移动的透镜。
- 内容区是一张实底的纸，圆角 8 像素，自己滚动。浅色 `rgb(255 255 255 / 0.84)`，深色 `rgb(6 6 6 / 0.84)`。

文字只有两级颜色，照 Vercel 规范的两种文字色。按变量算出的对比度（纸面下面取设计稿壁纸里最深的那种颜色）：

| 文字 | 浅色 | 深色 | WCAG AA 的要求 |
| --- | --- | --- | --- |
| 主文字 `#171717` / `#EDEDED` | 不低于 14 比 1 | 不低于 16 比 1 | 4.5 比 1 |
| 次要文字 `#4D4D4D` / `#A1A1A1` | 不低于 6.7 比 1 | 不低于 7.4 比 1 | 4.5 比 1 |
| 红色提醒 `#C81E1E` / `#FF6B6B` | 不低于 4.5 比 1 | 不低于 6.9 比 1 | 4.5 比 1 |
| 提醒虚线 `#7A7A7A` | 不低于 3.3 比 1 | 不低于 4.1 比 1 | 3 比 1 |

真机上纸面下面是用户的壁纸，比这里的推算更多变，做完要在深色和浅色壁纸各看一眼。

## 颜色变量

两套外观，变量名沿用 Glisse 的 `--lg-*`。标了“改”的三行和 Glisse 的默认值不同，原因见后面。

| 变量 | 用途 | 浅色 | 深色 |
| --- | --- | --- | --- |
| `--lg-glass` | 窗口着色（改） | `rgb(255 255 255 / 0.52)` | `rgb(30 30 33 / 0.6)` |
| `--lg-sidebar-glass` | 侧栏着色（改） | `rgb(227 226 225 / 0.55)` | `rgb(14 14 16 / 0.6)` |
| `--lg-field-glass` | 按钮的玻璃 | `rgb(252 252 252 / 0.5)` | `rgb(110 110 110 / 0.35)` |
| `--lg-field-glass-active` | 按钮悬停和按下时 | `rgb(236 236 240 / 0.8)` | `rgb(150 150 150 / 0.4)` |
| `--lg-field-outline` | 按钮外圈的半像素描边（改） | `rgb(0 0 0 / 0.1)` | `rgb(0 0 0 / 0.2)` |
| `--lg-field-shade` | 按钮左右两侧的暗边 | `rgb(0 0 0 / 0.08)` | `rgb(0 0 0 / 0.2)` |
| `--lg-field-inner` | 按钮上缘的内阴影 | `rgb(0 0 0 / 0.018)` | `transparent` |
| `--lg-edge` | 玻璃的半像素描边 | `rgb(0 0 0 / 0.08)` | `rgb(255 255 255 / 0.08)` |
| `--lg-edge-strong` | 窗口外圈的描边 | `rgb(0 0 0 / 0.16)` | `rgb(255 255 255 / 0.18)` |
| `--lg-drop` | 投影 | `rgb(0 0 0 / 0.06)` | `transparent` |
| `--lg-segment-track` | 分段控件的轨道着色（深色一行改过） | `rgb(118 118 128 / 0.12)` | `rgb(255 255 255 / 0.07)` |
| `--lg-segment-thumb` | 分段控件选中的那段下面的拇指 | `rgb(255 255 255)` | `rgb(235 235 245 / 0.3)` |
| `--lg-rim` | 边缘高光的强度 | `rgb(255 255 255 / 0.5)` | `rgb(255 255 255 / 0.16)` |
| `--lg-track` | 开关关着时的轨道 | `rgb(59 59 66 / 0.3)` | `rgb(235 235 245 / 0.3)` |
| `--lg-lens` | 侧栏里选中那一行的透镜 | `rgb(255 255 255 / 0.46)` | `rgb(255 255 255 / 0.13)` |
| `--lg-lens-edge` | 透镜的描边 | `rgb(255 255 255 / 0.6)` | `rgb(255 255 255 / 0.16)` |
| `--lg-lens-drop` | 透镜的投影 | `rgb(0 0 0 / 0.11)` | `transparent` |
| `--lg-separator` | 侧栏里的分隔线 | `rgb(60 60 67 / 0.15)` | `rgb(235 235 245 / 0.16)` |
| `--halo` | 窗口上缘的高光 | `rgb(255 255 255 / 0.7)` | `rgb(255 255 255 / 0.16)` |
| `--window-ring` | 窗口外面的一圈 | `rgb(0 0 0 / 0.1)` | `rgb(0 0 0 / 0.5)` |

改过的几处，原因各一句：

- 窗口和侧栏的着色：Glisse 的默认值是给它的官网定的，EarBuddy 的窗口更大，着色淡一点才看得到桌面的颜色。
- `--lg-field-outline` 从 0.06 提到 0.1：EarBuddy 的内容区是实底白纸，玻璃按钮后面没有可折射的画面，只剩描边能标出按钮的位置。
- 深色的分段控件轨道：Glisse 默认透明，EarBuddy 的控件大多落在深色纸面上，加 7% 的白才分得出轨道。

## 控件的画法

下面是从设计稿里摘出来的 CSS。Glisse 的几条规则同样适用于 nsh 的实现：

- 玻璃后面要有画面。玻璃控件放在实底纸面上时，它是一枚很淡的胶囊，这和 macOS 26 上的表现一致。
- 控件高度只有三档：28、32、40 像素。
- 一个视图里只放一个实心按钮，留给主操作；其余都是玻璃。
- 不在玻璃控件外再包一层玻璃，也不直接改它们的背景、边框和模糊，要改就改变量。
- 深色模式、降低透明度、增强对比度、减少动态效果，都由材质这一层自己响应。

玻璃按钮：

```css
.btn {
  height: 32px; padding: 0 14px; border-radius: 999px;
  background: var(--lg-field-glass);
  backdrop-filter: blur(3px) saturate(1.95);
  box-shadow:
    inset 0 4px 10px var(--lg-field-inner),
    inset 0 0.5px 0 var(--lg-rim),
    0 0 0 0.5px var(--lg-field-outline),
    1.5px 0 0 -0.5px var(--lg-field-shade),
    -1.5px 0 0 -0.5px var(--lg-field-shade),
    0 1px 3px var(--lg-drop);
}
.btn:hover, .btn:active { background: var(--lg-field-glass-active); }
.btn:active { transform: scale(0.97); }
```

实心按钮（主操作）把背景换成前景色，文字换成背景色，外加一层 `.5px` 的内描边：

```css
.btn.filled {
  background: var(--ink); color: var(--bg);
  box-shadow: inset 0 0 0 0.5px rgb(0 0 0 / 0.14), inset 0 0.5px 0 rgb(255 255 255 / 0.24), 0 1px 3px var(--lg-drop);
}
```

分段控件是一枚着色的胶囊轨道，选中的那段下面有一枚拇指：

```css
.seg {
  height: 32px; padding: 2px; border-radius: 999px;
  background-image:
    linear-gradient(var(--lg-segment-track), var(--lg-segment-track)),
    linear-gradient(var(--lg-field-glass), var(--lg-field-glass));
  backdrop-filter: blur(3px) saturate(1.9);
  box-shadow: /* 同玻璃按钮 */;
}
.seg .thumb {
  background: var(--lg-segment-thumb);
  backdrop-filter: blur(2px) brightness(1.15) saturate(1.5);
  box-shadow: 0 1px 3px rgb(0 0 0 / 0.14), 0 3px 8px rgb(0 0 0 / 0.06);
}
```

开关是 40 乘 24，轨道内缩 4 像素，一颗 18 像素的白钮滑 16 像素：

```css
.switch::before { inset: 4px; border-radius: 999px; background: var(--lg-track); }
.switch[aria-checked="true"]::before { background: var(--ink); }
.switch::after {
  top: 3px; left: 3px; width: 18px; height: 18px; background: #fff;
  box-shadow: 0 3px 8px rgb(0 0 0 / 0.18), 0 0 0 0.5px rgb(0 0 0 / 0.05), inset 0 0 0 1px rgb(255 255 255 / 0.5);
}
.switch[aria-checked="true"]::after { transform: translateX(16px); }
```

侧栏里选中行的透镜：

```css
.lens {
  border-radius: 10px;
  background: var(--lg-lens);
  backdrop-filter: blur(10px) brightness(1.12) saturate(1.6);
  box-shadow:
    inset 0 0 0 0.5px var(--lg-lens-edge),
    inset 0 1px 1px var(--lg-rim),
    0 1px 2px var(--lg-drop),
    0 8px 24px -10px var(--lg-lens-drop);
}
```

窗口：

```css
.window {
  border-radius: 8px;
  background: var(--lg-glass);
  backdrop-filter: blur(40px) saturate(1.8);
  box-shadow:
    inset 0 0 0 0.5px var(--lg-edge-strong),
    inset 0 1px 0 var(--halo),
    0 0 0 1px var(--window-ring),
    0 32px 70px -30px rgb(0 0 0 / 0.45);
}
```

## 动效

动效只在说明一次变化时出现。下表是设计稿里全部的动效，没有表外的。

| 变化 | 动效 | 时长与缓动 |
| --- | --- | --- |
| 换页 | 旧的一页留在原地淡出，新的一页同时淡入；两层之间纸面始终有内容，不会闪 | 淡出 160 毫秒 ease-in，淡入 300 毫秒 `cubic-bezier(0.22, 1, 0.36, 1)` |
| 侧栏选中行变化 | 透镜从上一行滑到新行 | 520 毫秒，`cubic-bezier(0.34, 1.28, 0.64, 1)` |
| 分段控件换选项 | 拇指滑过去，宽度跟着新选项变 | 同上 |
| 电量读数变化 | 圆环上的弧直接换成新的长度，没有过渡 | — |
| 按下按钮 | 按下时略变透明，松开后恢复 | 80 毫秒 |
| 开关 | 白钮滑到另一端，轨道颜色渐变 | 白钮 420 毫秒弹簧，颜色 250 毫秒 |
| 折叠块展开 | 箭头转过 90 度 | 300 毫秒弹簧 |
| 右键菜单 | 系统托盘菜单，系统自己的出现方式 | — |

没做的：悬停位移、自动播放的装饰动画、滚动入场、视差、电量圆环的过渡。电量几分钟才变一个百分点，圆环又是一张按读数现生成的图，为它逐帧重画换不来什么。系统要求减少动态效果时（Windows 的“动画效果”设置关着，`reduceMotion()` 读得到），上表的动效全部改成直接到位。

## 落到 nsh 之后的核对结果

2026-12-05，在 Windows 11（内部版本 26300）上的结论：

- **窗体材质**。读了 nsh 的源码（`crates/nsh-platform-windows/src/shell.rs`）：`window` 对应 Mica，`sidebar` 对应 Mica Alt，`popover` 和 `hud` 对应 Acrylic。EarBuddy 用 `popover`，窗口同时设 `transparent` 和 `backdrop`。这段代码只在 Windows 11 22H2（内部版本 22621）及以上生效。`platform.version` 在 Windows 上只给出 `"10.0"`，所以内部版本号由 Rust 模块读（`System.windowsBuild()`，走 `RtlGetVersion`）；22621 以下不设 `transparent`，窗口是不透明的纯色版。
- **逐控件的模糊没有用**。材质由系统画在整个窗口后面，应用里只有底色和光影，所以滚动时没有 `backdropFilter` 的开销。
- **过渡能动的属性**。`transitionProperty` 只接受能逐帧变的属性：`opacity`、`transform`、`translate`、`rotate`、`scale`、颜色、`box-shadow`、`clip-path`、`mask-image`。宽度、位置这类布局属性不在其中，写进去会被忽略并在日志里警告。所以透镜和分段控件的拇指用 `animateLayout` 滑动。弹簧曲线统一用 `cubic-bezier` 近似。
- **圆角**。要确定的圆角写在 `style` 的 `borderRadius` 里；同类名的圆角可能被组件自带的类盖过。
- **字体没有随安装包携带**。英文用系统的 Segoe UI，中文回落到微软雅黑，字重只有 400 和 500。
- **侧栏文字直接落在系统材质上**。深浅壁纸下各看一遍这件事还没有做。
