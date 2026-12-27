import { nativeTheme } from 'electron';
import type Config from '../config';
import { CONFIG_DARK_THEME_KEY, CONFIG_LIGHT_THEME_KEY, CONFIG_THEME_KEY } from '../theme-config';

// Mirrors the constants in theme-manager.ts, which is a renderer module and cannot be
// imported from the main process.
const AUTOMATIC_THEME_NAME = 'ui-automatic';
const LIGHT_THEME_NAME = 'ui-light';
const DARK_THEME_NAME = 'ui-dark';
const DEFAULT_THEME_NAME = 'ui-cyberpunk';

// `@background-primary` of the dark themes a first launch can start in. Other themes' colors are
// known once they have loaded.
const DEFAULT_BACKGROUNDS = { [DARK_THEME_NAME]: '#161616', [DEFAULT_THEME_NAME]: '#130b0c' };

/**
 * The color a new window shows until its page renders. Themes define their colors in LESS, which
 * only the renderer compiles, so this is the color ThemeManager saved the last time the theme
 * loaded.
 */
export function initialWindowBackground(config: Pick<Config, 'get'>): string {
  let theme = config.get(CONFIG_THEME_KEY) || DEFAULT_THEME_NAME;
  if (theme === AUTOMATIC_THEME_NAME) {
    theme = nativeTheme.shouldUseDarkColors
      ? config.get(CONFIG_DARK_THEME_KEY) || DARK_THEME_NAME
      : config.get(CONFIG_LIGHT_THEME_KEY) || LIGHT_THEME_NAME;
  }
  const saved = config.get('core.appearance.windowBackgrounds') || {};
  return saved[theme] || DEFAULT_BACKGROUNDS[theme] || '#fff';
}
