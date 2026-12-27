import {
  ThemedMenu,
  ThemedMenuItem,
  formatAccelerator,
  stripMnemonic,
  visibleItems,
} from '../src/themed-menu';
import { cancelIndex } from '../src/browser/themed-dialog';

describe('ThemedMenu', function () {
  afterEach(() => {
    document.querySelectorAll('.themed-menu-backdrop').forEach((el) => el.remove());
  });

  it('formats accelerators the way each platform writes them', () => {
    expect(formatAccelerator('CmdOrCtrl+Shift+C', 'darwin')).toEqual('⌘⇧C');
    expect(formatAccelerator('CmdOrCtrl+Shift+C', 'linux')).toEqual('Ctrl+Shift+C');
  });

  it('drops mnemonic markers and keeps escaped ampersands', () => {
    expect(stripMnemonic('&Copy')).toEqual('Copy');
    expect(stripMnemonic('Cut && Paste')).toEqual('Cut & Paste');
  });

  it('hides invisible items and the separators left without neighbours', () => {
    const items = [
      { type: 'separator' as const },
      { label: 'Reply' },
      { type: 'separator' as const },
      { label: 'Hidden', visible: false },
      { type: 'separator' as const },
      { label: 'Archive' },
      { type: 'separator' as const },
    ].map((o) => new ThemedMenuItem(o));

    expect(visibleItems(items).map((i) => i.label || i.type)).toEqual([
      'Reply',
      'separator',
      'Archive',
    ]);
  });

  it('runs the clicked item and closes', () => {
    const click = jasmine.createSpy('click');
    ThemedMenu.buildFromTemplate([{ label: 'Archive', click }]).popup();

    (document.querySelector('.themed-menu-item') as HTMLElement).click();

    expect(click).toHaveBeenCalled();
    expect(document.querySelector('.themed-menu')).toBe(null);
  });
});

describe('cancelIndex', function () {
  it('prefers an explicit cancelId, then a Cancel or No button, then the first button', () => {
    expect(cancelIndex({ message: '', buttons: ['A', 'B'], cancelId: 1 })).toEqual(1);
    expect(cancelIndex({ message: '', buttons: ['Delete', 'Cancel'] })).toEqual(1);
    expect(cancelIndex({ message: '', buttons: ['OK'] })).toEqual(0);
  });
});
