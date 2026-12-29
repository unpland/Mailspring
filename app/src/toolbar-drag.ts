const DRAG_THRESHOLD = 4;
const MENU_BAR_HEIGHT = 40;
const FIELD = '[contenteditable="true"], input, textarea';
// Window buttons never move a Mac window, and a search field's suggestions hang below the bar.
const FIXED = '.toolbar-window-controls, .suggestions, select';

/**
 * Moves the window when a press on one of the toolbar's controls turns into a drag, as Mac
 * toolbars do. `-webkit-app-region: drag` can't cover controls because it swallows their clicks.
 * Attach to the toolbar's `mousedown`, in the capture phase.
 */
export function beginToolbarDrag(event: MouseEvent) {
  const target = event.target as Element;
  if (event.button !== 0 || event.ctrlKey || target.closest(FIXED) || AppEnv.isFullScreen()) {
    return;
  }

  const field = target.closest<HTMLElement>(FIELD);
  if (field) {
    // Dragging in a field that's being edited selects its text.
    if (field.contains(document.activeElement)) return;
    // Focus waits for the release, so a drag doesn't open the search suggestions.
    event.preventDefault();
  }

  const { screenX, screenY } = event;
  const origin = AppEnv.getPosition() as { x: number; y: number };
  const top = (window.screen as any).availTop;
  let dragging = false;

  const onMove = (e: MouseEvent) => {
    if (!(e.buttons & 1)) {
      finish();
      return;
    }
    const dx = e.screenX - screenX;
    const dy = e.screenY - screenY;
    dragging = dragging || Math.hypot(dx, dy) >= DRAG_THRESHOLD;
    if (dragging) {
      e.preventDefault();
      e.stopPropagation();
      let y = origin.y + dy;
      // Unlike a native drag, setPosition would slide the bar under the menu bar. A pointer higher
      // than that is on a display above this one.
      if (e.screenY > top - MENU_BAR_HEIGHT) y = Math.max(y, top);
      AppEnv.setPosition(origin.x + dx, y);
    }
  };
  const onUp = () => {
    finish();
    if (dragging) {
      // The click that ends a drag follows this event in the same task.
      const swallow = (e: MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
      };
      window.addEventListener('click', swallow, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 0);
    } else if (field) {
      field.focus();
    }
  };
  const finish = () => {
    window.removeEventListener('mousemove', onMove, { capture: true });
    window.removeEventListener('mouseup', onUp, { capture: true });
  };
  window.addEventListener('mousemove', onMove, { capture: true });
  window.addEventListener('mouseup', onUp, { capture: true });
}
