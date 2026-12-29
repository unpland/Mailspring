const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

/**
 * This app uses the official Mailspring's profile, so both have the same accounts, mail and
 * settings. Electron's single-instance lock lives in the profile folder, so only one of the two
 * can run at a time.
 */
const SHARED_PROFILE_NAME = 'Mailspring';

// The schema version (`CURRENT_VERSION` in Mailspring-Sync's MailStore.cpp) of the sync engine we
// ship. Raise it together with the engine.
const DATABASE_VERSION = 17;

// Offset of `user_version` in a SQLite file: https://www.sqlite.org/fileformat.html#user_version_number
const USER_VERSION_OFFSET = 60;

// The schema version of the mail database in a profile, or null when it has none.
function readDatabaseVersion(configDirPath) {
  const header = Buffer.alloc(USER_VERSION_OFFSET + 4);
  let file;
  try {
    file = fs.openSync(path.join(configDirPath, 'edgehill.db'), 'r');
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
  try {
    fs.readSync(file, header, 0, header.length, 0);
  } finally {
    fs.closeSync(file);
  }
  return header.readUInt32BE(USER_VERSION_OFFSET);
}

/**
 * True when a newer Mailspring has upgraded the shared mail database past what this build knows.
 * Databases are never downgraded, so opening it could fail or write rows the newer app can't use.
 */
function databaseIsTooNew(configDirPath) {
  return readDatabaseVersion(configDirPath) > DATABASE_VERSION;
}

// The executable of a running process, or null.
function executableOf(pid) {
  try {
    return execFileSync('/bin/ps', ['-p', `${pid}`, '-o', 'comm='], { encoding: 'utf8' }).trim();
  } catch (err) {
    return null;
  }
}

/**
 * True when the official Mailspring has this profile open. To be asked before requesting the
 * single-instance lock: if the lock's holder is slow to answer, Chromium kills it or, when its
 * executable has another name, ignores the lock and lets both apps run.
 *
 * On macOS and Linux the lock is a link to `<hostname>-<pid>`, which a crash can leave behind, so
 * the process has to exist and be a Mailspring other than this app.
 */
function officialAppHasProfileOpen(configDirPath, ownExecutable = process.execPath) {
  let lock;
  try {
    lock = fs.readlinkSync(path.join(configDirPath, 'SingletonLock'));
  } catch (err) {
    return false;
  }
  const executable = executableOf(parseInt(lock.split('-').pop(), 10));
  return (
    !!executable &&
    path.basename(executable) !== path.basename(ownExecutable) &&
    path.basename(executable).toLowerCase() === SHARED_PROFILE_NAME.toLowerCase()
  );
}

module.exports = {
  SHARED_PROFILE_NAME,
  DATABASE_VERSION,
  readDatabaseVersion,
  databaseIsTooNew,
  officialAppHasProfileOpen,
};
