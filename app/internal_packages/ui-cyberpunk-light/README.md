# Cyberpunk Light

`ui-cyberpunk` in daylight: the same shapes, type and icons, drawn in ink, red and cyan on pale
steel. It has no copies of that theme's styles. Each stylesheet here imports its counterpart there
and then this theme's variables, and LESS uses a variable's last definition everywhere, so a change
to a shared style shows up in both.

- `styles/ui-variables.less`: the palette, and the other values that differ from the dark theme.
- `styles/daylight.less`: the few rules that can't be a variable. Try a variable first.

## Rules of thumb

- Neon goes in fills, under dark text or a dark outline. On these surfaces it is too pale for text
  and thin lines, which use the darker `@cp-red`, `@cp-cyan`, `@cp-amber` and so on.
- Text colors keep at least 4.5:1 on every surface, including `@cp-cyan-fill`.
- In shared styles, write colors as `@cp-*` variables. A literal dark or white works in one theme only.
