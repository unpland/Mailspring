import { ipcRenderer } from 'electron';
import fs from 'fs';
import path from 'path';
import { ThemedMenu, ThemedMenuItem } from './themed-menu';

// A theme opts in by shipping this stylesheet, which styles static/themed-dialog.html.
const DIALOG_STYLESHEET = 'system-dialog.less';

function dialogStylesheetPath() {
  const theme = AppEnv.themes && AppEnv.themes.getActiveTheme();
  if (!theme) return null;
  const stylesheet = path.join(theme.getStylesheetsPath(), DIALOG_STYLESHEET);
  return fs.existsSync(stylesheet) ? stylesheet : null;
}

// Electron takes an optional parent window first. Each dialog covers the window that asked for it.
function dialogRequest(args: any[]) {
  const options = args.length > 1 ? args[1] : args[0];
  const { type, title, message, detail, buttons, defaultId, cancelId } = options;
  const { checkboxLabel, checkboxChecked } = options;
  return {
    css: AppEnv.themes.cssContentsOfStylesheet(dialogStylesheetPath()),
    options: {
      type,
      title,
      message,
      detail,
      buttons,
      defaultId,
      cancelId,
      checkboxLabel,
      checkboxChecked,
    },
  };
}

function themedDialogModule(nativeDialog: any) {
  const overrides = {
    showMessageBox: (...args: any[]) =>
      ipcRenderer.invoke('show-themed-message-box', dialogRequest(args)),
    // Blocks this window until the main process sets the reply, as the native call does.
    showMessageBoxSync: (...args: any[]) =>
      ipcRenderer.sendSync('show-themed-message-box-sync', dialogRequest(args)),
  };
  return new Proxy(nativeDialog, {
    get: (target, key) => overrides[key as string] || target[key],
  });
}

// `remote.Menu()` is called with and without `new`.
function constructorProxy(ctor: any) {
  return new Proxy(ctor, { apply: (target, _this, args) => new target(...args) });
}

/**
 * Message boxes and context menus are drawn by the OS, out of reach of stylesheets. While the
 * active theme styles them, `dialog`, `Menu` and `MenuItem` from `@electron/remote` resolve to
 * equivalents drawn by the app. Everything else, including file pickers, stays native.
 */
export function installThemedNativeUI() {
  const id = require.resolve('@electron/remote');
  const remote = require('@electron/remote');
  const menu = constructorProxy(ThemedMenu);
  const menuItem = constructorProxy(ThemedMenuItem);

  // The module defines its members as non-configurable getters, so they can't be redefined.
  require.cache[id].exports = new Proxy(remote, {
    get(target, key) {
      if ((key === 'Menu' || key === 'MenuItem' || key === 'dialog') && dialogStylesheetPath()) {
        if (key === 'Menu') return menu;
        if (key === 'MenuItem') return menuItem;
        return themedDialogModule(target.dialog);
      }
      return target[key];
    },
  });
}
