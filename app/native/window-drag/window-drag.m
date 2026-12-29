// Lets a frameless window be dragged by a press that follows another press at the same spot.
//
// macOS treats such a press as the second half of a double-click: -performWindowDragWithEvent: leaves
// the window where it is, even when the event says clickCount 1. This monitor takes those presses
// and moves the window itself. A release without movement passes through, so double-clicks still zoom.
#import <AppKit/AppKit.h>

static const CGFloat kSameSpot = 10;
static const CGFloat kDragThreshold = 3;

static CGFloat distance(NSPoint a, NSPoint b) { return hypot(a.x - b.x, a.y - b.y); }

// Chromium's content view declines hits in `-webkit-app-region: drag` areas.
static BOOL isInDragArea(NSEvent *event) {
  NSView *content = event.window.contentView;
  NSPoint point = [content.superview convertPoint:event.locationInWindow fromView:nil];
  return content && NSPointInRect(point, content.frame) && [content hitTest:point] == nil;
}

static void moveWindow(NSWindow *window, NSPoint origin) {
  NSPoint pointer = NSEvent.mouseLocation;
  for (NSScreen *screen in NSScreen.screens) {
    if (NSMouseInRect(pointer, screen.frame, NO)) {
      // The menu bar stays clear, as in a native drag.
      origin.y = MIN(origin.y, NSMaxY(screen.visibleFrame) - NSHeight(window.frame));
    }
  }
  [window setFrameOrigin:origin];
}

static void installMonitor(void) {
  static NSTimeInterval lastPressTime = 0;
  static NSPoint pressPoint;
  static NSPoint windowOrigin;
  static __weak NSWindow *draggedWindow = nil;
  static BOOL moved = NO;

  NSEventMask mask =
      NSEventMaskLeftMouseDown | NSEventMaskLeftMouseDragged | NSEventMaskLeftMouseUp;
  [NSEvent addLocalMonitorForEventsMatchingMask:mask handler:^NSEvent *(NSEvent *event) {
    NSPoint pointer = NSEvent.mouseLocation;

    if (event.type == NSEventTypeLeftMouseDown) {
      BOOL repeated = event.clickCount > 1 ||
                      (event.timestamp - lastPressTime <= NSEvent.doubleClickInterval &&
                       distance(pointer, pressPoint) <= kSameSpot);
      lastPressTime = event.timestamp;
      pressPoint = pointer;
      moved = NO;
      BOOL takesOver = repeated && !(event.modifierFlags & NSEventModifierFlagControl) &&
                       event.window.movable &&
                       !(event.window.styleMask & NSWindowStyleMaskFullScreen) &&
                       isInDragArea(event);
      draggedWindow = takesOver ? event.window : nil;
      windowOrigin = event.window.frame.origin;
      return takesOver ? nil : event;
    }

    NSWindow *window = draggedWindow;
    if (!window) return event;

    if (event.type == NSEventTypeLeftMouseDragged) {
      moved = moved || distance(pointer, pressPoint) > kDragThreshold;
      if (moved) {
        moveWindow(window, NSMakePoint(windowOrigin.x + pointer.x - pressPoint.x,
                                       windowOrigin.y + pointer.y - pressPoint.y));
      }
      return nil;
    }

    draggedWindow = nil;
    return moved ? nil : event;
  }];
}

// The entry point Node-API looks up by name. Taking no Node headers keeps the build to one command.
__attribute__((visibility("default"))) void *napi_register_module_v1(void *env, void *exports) {
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    installMonitor();
  });
  return exports;
}
