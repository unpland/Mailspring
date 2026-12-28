# Cyberpunk

A game-interface skin for Mailspring. Everything is drawn in CSS and inline SVG; the artwork and
icons are original. Fonts: Rajdhani and Share Tech Mono, SIL Open Font License (see `fonts/`).

## Files

- `styles/ui-variables.less`: the palette (`@cp-*`) and the values it gives Mailspring's own
  variables. Variables only, because every stylesheet in the app imports it.
- `styles/hud.less`: mixins for shapes and type: `.hud-panel()`, `.hud-button()`,
  `.hud-button-solid()`, `.hud-label()`, `.hud-micro()`, `.hud-selected-row()`, `.hud-brackets()`,
  `.hud-icon()`, `.hud-backdrop()`.
- `styles/controls.less`: buttons, fields, scrollbars and tags, shared by all screens.
- `styles/icons.less`: replaces the app's mask icons.
- `styles/identity-page.less`: the Mailspring ID web pages in the welcome window. The app adds it to
  them itself, so it is not in `styles/index.less`.
- One file per screen after that. Add new ones to `styles/index.less`.

## Rules of thumb

- `ui-cyberpunk-light` reuses all of these styles with its own values, so check changes in both. Colors
  and filters that depend on a dark background belong in `styles/ui-variables.less`.
- Red draws frames and labels. Cyan means selected, focused or editable. Green, amber and yellow
  are for status only.
- Reading text is `@cp-text` in the regular face, never red and never uppercase.
- Use `.hud-micro()` for counts and times, not for sentences.
- The shared `.btn` paints its fill with `border-image`, which covers `background-image`. A button
  that draws its own icon needs `border-image: none`.
