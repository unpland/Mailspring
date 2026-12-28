// Where the theme selection is saved. An official Mailspring install uses the same config.json and
// reads `core.theme` and its light and dark names, but doesn't have our themes. Separate keys let
// each app keep its own look. Shared by the main process and the renderer.
export const CONFIG_THEME_KEY = 'fork.theme';
export const CONFIG_LIGHT_THEME_KEY = 'fork.lightThemeName';
export const CONFIG_DARK_THEME_KEY = 'fork.darkThemeName';

// Likewise separate from the official app's compiled styles, which come from different sources.
export const LESS_CACHE_DIRNAME = 'fork-compile-cache';
