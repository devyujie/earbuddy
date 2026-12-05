---
name: liquid-glass-ui
description: EarBuddy's glass controls follow Liquid Glass UI — the lens that travels between tabs, the button that swells and pulls, the switch whose knob becomes a lens, the select whose list swells out of its button, the dialog that rises in frosted glass. Use when styling or animating a glass control in EarBuddy, or when a value of one is in question.
---

# Liquid Glass UI in EarBuddy

[Liquid Glass UI](https://liquidglass.onemorethink.dev/docs) is a React kit of Liquid Glass controls, MIT licensed ([bilalgursen/liquid-glass](https://github.com/bilalgursen/liquid-glass)). EarBuddy runs neither React nor WebGL. It takes the kit's material, sizes and choreography and draws them in nsh.

1. **The values EarBuddy uses are in [docs/design/liquid-glass-and-motion.md](../../../docs/design/liquid-glass-and-motion.md)**, each with the page of the kit it comes from and the places EarBuddy differs. Read it first. To change a value, change the design sketch and that document, then the code.
2. **For what that document leaves out, read the kit's own page under `reference/`**: `tabs.md` (the lens), `button.md` (sizes, pull, how two buttons melt into one), `switch.md`, `select.md` (the stretching list), `dialog.md`, `card.md` (the frost), and `popover.md`, `dropdown-menu.md`, `button-group.md` for controls EarBuddy has not used yet. The pages are the kit's documentation as it stood on 2026-12-06, unchanged.
3. **Glass in EarBuddy has nothing sharp behind it but its own labels.** The kit repaints what lies behind a control and bends it; nsh on Windows can only blur, brighten and saturate what is behind a view, and draws no masks. So a lens sits under its labels, and a label it covers moves and grows towards the lens's centre instead of being refracted. The construction is in the design document.
