// Lets a frameless window be dragged by a press that macOS counts as part of a double-click.
//
// macOS doesn't move a window for a press whose clickCount is above 1, so a drag begun soon after a
// click at the same spot leaves the window where it is. This monitor hands such presses on as single
// ones. The release keeps its count, so a double-click still zooms, unless the press became a drag.
#import <AppKit/AppKit.h>

static const CGFloat kDragThreshold = 3;

static NSEvent *asSingleClick(NSEvent *event) {
  return [NSEvent mouseEventWithType:event.type
                            location:event.locationInWindow
                       modifierFlags:event.modifierFlags
                           timestamp:event.timestamp
                        windowNumber:event.windowNumber
                             context:nil
                         eventNumber:event.eventNumber
                          clickCount:1
                            pressure:event.pressure];
}

// Chromium's content view declines hits in `-webkit-app-region: drag` areas.
static BOOL isInDragArea(NSEvent *event) {
  NSView *content = event.window.contentView;
  NSPoint point = [content.superview convertPoint:event.locationInWindow fromView:nil];
  return content && NSPointInRect(point, content.frame) && [content hitTest:point] == nil;
}

static void installMonitor(void) {
  static BOOL pressedInDragArea = NO;
  static NSPoint pressedAt;

  [NSEvent addLocalMonitorForEventsMatchingMask:NSEventMaskLeftMouseDown | NSEventMaskLeftMouseUp
                                        handler:^NSEvent *(NSEvent *event) {
    if (event.type == NSEventTypeLeftMouseDown) {
      pressedInDragArea = event.clickCount > 1 && isInDragArea(event);
      pressedAt = NSEvent.mouseLocation;
      return pressedInDragArea ? asSingleClick(event) : event;
    }
    NSPoint now = NSEvent.mouseLocation;
    BOOL dragged = hypot(now.x - pressedAt.x, now.y - pressedAt.y) > kDragThreshold;
    BOOL endsDrag = pressedInDragArea && dragged;
    pressedInDragArea = NO;
    return endsDrag ? asSingleClick(event) : event;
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
