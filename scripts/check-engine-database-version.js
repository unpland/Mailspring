// Fails when the sync engine creates databases of another version than DATABASE_VERSION, which
// happens when a merge from upstream brings a new engine. The app would then refuse to open the
// mail database that its own engine has just upgraded.
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { DATABASE_VERSION, readDatabaseVersion } = require('../app/src/browser/shared-profile');

const configDirPath = fs.mkdtempSync(path.join(os.tmpdir(), 'mailspring-engine-check-'));
try {
  execFileSync(path.resolve(__dirname, '..', 'app', 'mailsync'), ['--mode', 'migrate'], {
    env: { ...process.env, CONFIG_DIR_PATH: configDirPath, IDENTITY_SERVER: 'unknown' },
    timeout: 60000,
  });
  const actual = readDatabaseVersion(configDirPath);
  if (actual !== DATABASE_VERSION) {
    console.error(
      `The sync engine uses database version ${actual}, but DATABASE_VERSION in ` +
        `app/src/browser/shared-profile.js is ${DATABASE_VERSION}. Raise it with the engine.`
    );
    process.exitCode = 1;
  } else {
    console.log(`Sync engine and app agree on database version ${actual}.`);
  }
} finally {
  fs.rmSync(configDirPath, { recursive: true, force: true });
}
