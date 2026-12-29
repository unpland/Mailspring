const fs = require('fs');
const path = require('path');

/**
 * Loads the macOS addon in app/native/window-drag, which keeps the window draggable by a press that
 * comes soon after a click. In development it exists only after `npm run build:window-drag`.
 */
exports.installWindowDragFix = (resourcePath, resourcesDir) => {
  if (process.platform !== 'darwin') return false;
  const addon = [
    path.join(resourcesDir, 'window-drag.node'),
    path.join(resourcePath, 'native', 'window-drag', 'build', 'window-drag.node'),
  ].find(candidate => fs.existsSync(candidate));
  if (!addon) return false;

  try {
    require(addon);
    return true;
  } catch (err) {
    console.warn(`Could not load the window drag addon: ${err.message}`);
    return false;
  }
};
