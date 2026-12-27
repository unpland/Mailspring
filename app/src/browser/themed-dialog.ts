import { BrowserWindow, IpcMain, MessageBoxOptions, MessageBoxReturnValue } from 'electron';
import path from 'path';
import { handleFromMailspringWindows, onFromMailspringWindows } from './trusted-ipc';

type DialogRequest = { css: string; options: MessageBoxOptions };

/** The button Escape picks: Electron's rule for message boxes without a `cancelId`. */
export function cancelIndex({ buttons = [], cancelId }: MessageBoxOptions) {
  if (cancelId !== undefined) return cancelId;
  return Math.max(
    0,
    buttons.findIndex((b) => /^(cancel|no)$/i.test(b))
  );
}

/**
 * Shows a message box drawn by the app. Its window is transparent and exactly covers the one that
 * asked: the backdrop dims that window and catches the clicks meant for it, which would otherwise
 * be delivered once its blocked renderer resumes.
 */
async function showThemedMessageBox(
  resourcePath: string,
  parent: BrowserWindow,
  { css, options }: DialogRequest
): Promise<MessageBoxReturnValue> {
  const cancelled = {
    response: cancelIndex(options),
    checkboxChecked: !!options.checkboxChecked,
  };
  const win = new BrowserWindow({
    ...parent.getBounds(),
    parent,
    show: false,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
  });
  const closed = new Promise<MessageBoxReturnValue>((resolve) =>
    win.once('closed', () => resolve(cancelled))
  );
  const follow = () => win.isDestroyed() || win.setBounds(parent.getBounds());
  parent.on('resize', follow);
  parent.on('move', follow);

  try {
    await win.loadFile(path.join(resourcePath, 'static', 'themed-dialog.html'));
    await win.webContents.insertCSS(css);
    const request = JSON.stringify({ ...options, cancelId: cancelled.response });
    const answer = win.webContents.executeJavaScript(`showMessageBox(${request})`);
    answer.catch(() => {});
    win.show();
    return await Promise.race([answer, closed]);
  } finally {
    parent.removeListener('resize', follow);
    parent.removeListener('move', follow);
    if (!win.isDestroyed()) win.destroy();
    if (!parent.isDestroyed()) parent.focus();
  }
}

export function registerThemedDialogs(ipcMain: IpcMain, resourcePath: string) {
  const show = (sender: Electron.WebContents, request: DialogRequest) =>
    showThemedMessageBox(resourcePath, BrowserWindow.fromWebContents(sender), request);

  handleFromMailspringWindows(ipcMain, 'show-themed-message-box', (event, request) =>
    show(event.sender, request)
  );
  onFromMailspringWindows(ipcMain, 'show-themed-message-box-sync', async (event, request) => {
    // The asking window stays frozen until it gets a reply, so a failure has to send one too.
    let response = cancelIndex(request.options);
    try {
      ({ response } = await show(event.sender, request));
    } catch (err) {
      console.error('Unable to show a themed message box', err);
    }
    event.returnValue = response;
  });
}
