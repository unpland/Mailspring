import { beginToolbarDrag } from '../src/toolbar-drag';

describe('beginToolbarDrag', function () {
  let bar: HTMLElement;
  let button: HTMLElement;
  let field: HTMLInputElement;
  let clicks: number;

  const mouse = (type: string, target: Element, x: number, y: number, buttons = 1) => {
    const event = new MouseEvent(type, {
      bubbles: true,
      cancelable: true,
      screenX: x,
      screenY: y,
      buttons,
    });
    target.dispatchEvent(event);
    return event;
  };

  beforeEach(() => {
    bar = document.createElement('div');
    bar.innerHTML = `<button>Archive</button><input value="query" />
      <div class="toolbar-window-controls"><button class="close"></button></div>`;
    document.body.appendChild(bar);
    button = bar.querySelector('button');
    field = bar.querySelector('input');
    clicks = 0;
    button.addEventListener('click', () => (clicks += 1));
    bar.addEventListener('mousedown', beginToolbarDrag, true);
    spyOn(AppEnv, 'isFullScreen').andReturn(false);
    spyOn(AppEnv, 'getPosition').andReturn({ x: 100, y: 200 });
    spyOn(AppEnv, 'setPosition');
  });

  afterEach(() => {
    window.dispatchEvent(new MouseEvent('mouseup'));
    // Timers are faked in specs. A drag's click guard would otherwise swallow a later spec's click.
    advanceClock(1);
    bar.remove();
  });

  it('moves the window by the pointer and swallows the click that ends the drag', () => {
    mouse('mousedown', button, 500, 500);
    mouse('mousemove', button, 530, 520);
    expect(AppEnv.setPosition).toHaveBeenCalledWith(130, 220);
    mouse('mouseup', button, 530, 520, 0);
    mouse('click', button, 530, 520, 0);
    expect(clicks).toBe(0);

    mouse('mousemove', button, 600, 600, 0);
    expect((AppEnv.setPosition as any).callCount).toBe(1);
  });

  it('leaves a click alone when the pointer barely moves', () => {
    mouse('mousedown', button, 500, 500);
    mouse('mousemove', button, 502, 501);
    mouse('mouseup', button, 502, 501, 0);
    mouse('click', button, 502, 501, 0);
    expect(AppEnv.setPosition).not.toHaveBeenCalled();
    expect(clicks).toBe(1);
  });

  it('focuses a field on release, and not after a drag', () => {
    spyOn(field, 'focus');
    mouse('mousedown', field, 500, 500);
    mouse('mousemove', field, 540, 500);
    mouse('mouseup', field, 540, 500, 0);
    expect(field.focus).not.toHaveBeenCalled();

    expect(mouse('mousedown', field, 500, 500).defaultPrevented).toBe(true);
    mouse('mouseup', field, 500, 500, 0);
    expect(field.focus).toHaveBeenCalled();
  });

  it('ignores the window buttons', () => {
    mouse('mousedown', bar.querySelector('.close'), 500, 500);
    mouse('mousemove', bar, 540, 540);
    expect(AppEnv.setPosition).not.toHaveBeenCalled();
  });
});
