import type { MenuItemConstructorOptions, PopupOptions } from 'electron';
import { webFrame } from 'electron';

type Template = Array<MenuItemConstructorOptions | ThemedMenuItem>;

const VIEWPORT_MARGIN = 6;
const SUBMENU_DELAY = 140;
const MAC_KEYS = {
  CmdOrCtrl: '⌘',
  CommandOrControl: '⌘',
  Cmd: '⌘',
  Command: '⌘',
  Ctrl: '⌃',
  Control: '⌃',
  Alt: '⌥',
  Option: '⌥',
  Shift: '⇧',
};

export function formatAccelerator(accelerator: string, platform: string = process.platform) {
  const keys = accelerator.split('+');
  if (platform === 'darwin') return keys.map((k) => MAC_KEYS[k] || k).join('');
  return keys.map((k) => (/^(CmdOrCtrl|CommandOrControl)$/.test(k) ? 'Ctrl' : k)).join('+');
}

/** Menu labels mark their mnemonic with `&`, and escape a literal one as `&&`. */
export function stripMnemonic(label: string) {
  return label.replace(/&(.)/g, '$1');
}

export class ThemedMenuItem {
  type: MenuItemConstructorOptions['type'];
  label: string;
  enabled: boolean;
  visible: boolean;
  checked: boolean;
  accelerator?: string;
  submenu?: ThemedMenu;
  click?: (...args: any[]) => void;

  constructor(options: MenuItemConstructorOptions) {
    this.type = options.type || (options.submenu ? 'submenu' : 'normal');
    this.label = stripMnemonic(options.label || '');
    this.enabled = options.enabled !== false;
    this.visible = options.visible !== false;
    this.checked = !!options.checked;
    this.accelerator = options.accelerator as string;
    this.click = options.click as any;
    if (options.submenu) {
      this.submenu =
        (options.submenu as any) instanceof ThemedMenu
          ? (options.submenu as any)
          : ThemedMenu.buildFromTemplate(options.submenu as Template);
    }
  }
}

/** Items to draw: hidden ones dropped, and no leading, trailing or doubled separators. */
export function visibleItems(items: ThemedMenuItem[]) {
  const shown = items.filter((i) => i.visible);
  return shown.filter(
    (item, idx) =>
      item.type !== 'separator' ||
      (idx > 0 &&
        shown[idx - 1].type !== 'separator' &&
        shown.slice(idx + 1).some((later) => later.type !== 'separator'))
  );
}

/**
 * Stands in for Electron's `Menu` in a renderer, drawing the menu in the page so the theme can
 * style it. It never takes focus: Cut, Copy and Paste act on whatever was focused when it opened.
 */
export class ThemedMenu {
  static _open: ThemedMenu | null = null;

  items: ThemedMenuItem[] = [];

  private _backdrop: HTMLElement | null = null;
  private _panels: { el: HTMLElement; items: ThemedMenuItem[]; selected: number }[] = [];
  private _submenuTimer: ReturnType<typeof setTimeout>;
  private _keyTargets: Window[] = [];
  private _onClosed?: () => void;

  static buildFromTemplate(template: Template) {
    const menu = new ThemedMenu();
    template.forEach((entry) => menu.append(entry));
    return menu;
  }

  append(entry: MenuItemConstructorOptions | ThemedMenuItem) {
    this.items.push(entry instanceof ThemedMenuItem ? entry : new ThemedMenuItem(entry));
  }

  insert(position: number, entry: MenuItemConstructorOptions | ThemedMenuItem) {
    this.items.splice(
      position,
      0,
      entry instanceof ThemedMenuItem ? entry : new ThemedMenuItem(entry)
    );
  }

  popup(options: PopupOptions = {}) {
    if (ThemedMenu._open) ThemedMenu._open.closePopup();
    ThemedMenu._open = this;
    this._onClosed = options.callback;

    const { x, y } = this._origin(options);
    this._backdrop = document.createElement('div');
    this._backdrop.className = 'themed-menu-backdrop';
    // Keeps focus, and the text selection the menu acts on, where they were.
    this._backdrop.addEventListener('mousedown', (event) => {
      event.preventDefault();
      if (event.target === this._backdrop) this.closePopup();
    });
    this._backdrop.addEventListener('contextmenu', (event) => event.preventDefault());
    document.body.appendChild(this._backdrop);
    this._openPanel(this.items, { left: x, right: x, top: y });

    const frame = document.activeElement;
    this._keyTargets = [window];
    if (frame instanceof HTMLIFrameElement && frame.contentDocument) {
      this._keyTargets.push(frame.contentWindow);
    }
    this._keyTargets.forEach((t) => t.addEventListener('keydown', this._onKeyDown, true));
    window.addEventListener('blur', this._onWindowChanged);
    window.addEventListener('resize', this._onWindowChanged);
  }

  closePopup() {
    if (!this._backdrop) return;
    clearTimeout(this._submenuTimer);
    this._backdrop.remove();
    this._backdrop = null;
    this._panels = [];
    this._keyTargets.forEach((t) => t.removeEventListener('keydown', this._onKeyDown, true));
    this._keyTargets = [];
    window.removeEventListener('blur', this._onWindowChanged);
    window.removeEventListener('resize', this._onWindowChanged);
    if (ThemedMenu._open === this) ThemedMenu._open = null;
    if (this._onClosed) this._onClosed();
  }

  _onWindowChanged = () => this.closePopup();

  // `popup` takes window coordinates, which page zoom scales, and defaults to the cursor. Menus
  // built after awaiting something have no event to read it from.
  _origin({ x, y }: PopupOptions) {
    const event = window.event;
    if (x !== undefined && y !== undefined) {
      const zoom = webFrame.getZoomFactor();
      return { x: x / zoom, y: y / zoom };
    }
    if (event && 'clientX' in event) {
      const { clientX, clientY, view } = event as MouseEvent;
      const frame = view && view !== window ? view.frameElement : null;
      const offset = frame ? frame.getBoundingClientRect() : { left: 0, top: 0 };
      return { x: clientX + offset.left, y: clientY + offset.top };
    }
    const { screen, getCurrentWindow } = require('@electron/remote');
    const cursor = screen.getCursorScreenPoint();
    const bounds = getCurrentWindow().getContentBounds();
    const zoom = webFrame.getZoomFactor();
    return { x: (cursor.x - bounds.x) / zoom, y: (cursor.y - bounds.y) / zoom };
  }

  _openPanel(menuItems: ThemedMenuItem[], anchor: { left: number; right: number; top: number }) {
    const items = visibleItems(menuItems);
    const el = document.createElement('div');
    const depth = this._panels.length;
    el.className = 'themed-menu';
    el.setAttribute('role', 'menu');

    items.forEach((item, idx) => {
      const row = document.createElement('div');
      row.className = `themed-menu-item type-${item.type}`;
      if (item.type === 'separator') {
        row.setAttribute('role', 'separator');
        el.appendChild(row);
        return;
      }
      const checkable = item.type === 'checkbox' || item.type === 'radio';
      row.setAttribute('role', checkable ? `menuitem${item.type}` : 'menuitem');
      if (checkable) row.setAttribute('aria-checked', `${item.checked}`);
      if (!item.enabled) row.setAttribute('aria-disabled', 'true');

      const label = document.createElement('span');
      label.className = 'label';
      label.textContent = item.label;
      row.appendChild(label);
      if (item.accelerator) {
        const keys = document.createElement('span');
        keys.className = 'accelerator';
        keys.textContent = formatAccelerator(item.accelerator);
        row.appendChild(keys);
      }
      row.addEventListener('mouseenter', () => {
        this._select(depth, idx);
        clearTimeout(this._submenuTimer);
        this._submenuTimer = setTimeout(() => this._openSubmenu(depth), SUBMENU_DELAY);
      });
      row.addEventListener('click', () => {
        this._select(depth, idx);
        this._activate(depth);
      });
      el.appendChild(row);
    });

    this._backdrop.appendChild(el);
    this._panels.push({ el, items, selected: -1 });

    const { width, height } = el.getBoundingClientRect();
    const maxLeft = window.innerWidth - width - VIEWPORT_MARGIN;
    const maxTop = window.innerHeight - height - VIEWPORT_MARGIN;
    const left = anchor.right > maxLeft ? anchor.left - width : anchor.right;
    el.style.left = `${Math.max(VIEWPORT_MARGIN, Math.min(left, maxLeft))}px`;
    el.style.top = `${Math.max(VIEWPORT_MARGIN, Math.min(anchor.top, maxTop))}px`;
  }

  _select(depth: number, idx: number) {
    this._panels.splice(depth + 1).forEach((p) => p.el.remove());
    const panel = this._panels[depth];
    panel.selected = idx;
    Array.from(panel.el.children).forEach((row, i) => {
      const selected = i === idx && panel.items[i].enabled;
      row.classList.toggle('selected', selected);
      if (selected) row.scrollIntoView({ block: 'nearest' });
    });
  }

  _openSubmenu(depth: number) {
    const panel = this._panels[depth];
    const item = panel && panel.items[panel.selected];
    if (!item || !item.submenu || !item.enabled || this._panels.length > depth + 1) return;
    this._openPanel(item.submenu.items, panel.el.children[panel.selected].getBoundingClientRect());
  }

  _activate(depth: number) {
    const panel = this._panels[depth];
    const item = panel.items[panel.selected];
    if (!item || !item.enabled) return;
    if (item.submenu) {
      this._openSubmenu(depth);
      return;
    }
    this.closePopup();
    if (item.click) item.click(item, AppEnv.getCurrentWindow(), {});
  }

  _move(step: 1 | -1) {
    const depth = this._panels.length - 1;
    const { items, selected } = this._panels[depth];
    const count = items.length;
    let idx = selected < 0 && step < 0 ? count : selected;
    for (let i = 0; i < count; i++) {
      idx = (idx + step + count) % count;
      if (items[idx].type !== 'separator' && items[idx].enabled) {
        this._select(depth, idx);
        return;
      }
    }
  }

  _onKeyDown = (event: KeyboardEvent) => {
    const depth = this._panels.length - 1;
    event.preventDefault();
    event.stopImmediatePropagation();

    if (event.key === 'ArrowDown') this._move(1);
    else if (event.key === 'ArrowUp') this._move(-1);
    else if (event.key === 'ArrowRight') {
      this._openSubmenu(depth);
      if (this._panels.length - 1 > depth) this._move(1);
    } else if (event.key === 'ArrowLeft' && depth > 0)
      this._select(depth - 1, this._panels[depth - 1].selected);
    else if (event.key === 'Enter' || event.key === ' ') this._activate(depth);
    else if (event.key === 'Escape') this.closePopup();
  };
}
