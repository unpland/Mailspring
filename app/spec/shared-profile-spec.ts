import { ChildProcess, spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import Database from 'better-sqlite3';
import {
  DATABASE_VERSION,
  databaseIsTooNew,
  officialAppHasProfileOpen,
} from '../src/browser/shared-profile';

let dir: string;

describe('officialAppHasProfileOpen', () => {
  let holder: ChildProcess;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shared-profile-spec-'));
    const executable = path.join(dir, 'Mailspring');
    fs.copyFileSync('/bin/sleep', executable);
    fs.chmodSync(executable, 0o755);
    holder = spawn(executable, ['30']);
  });
  afterEach(() => {
    holder.kill();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  const lockBy = (pid: number) => fs.symlinkSync(`my-host-${pid}`, path.join(dir, 'SingletonLock'));

  it('is true while a Mailspring that is not this app holds the lock', () => {
    lockBy(holder.pid);
    expect(officialAppHasProfileOpen(dir, '/Applications/Other.app/Other')).toBe(true);
    expect(officialAppHasProfileOpen(dir, '/elsewhere/Mailspring')).toBe(false);
  });

  it('is false without a lock, and when the process in it is not Mailspring', () => {
    expect(officialAppHasProfileOpen(dir, '/x/Other')).toBe(false);
    lockBy(process.pid);
    expect(officialAppHasProfileOpen(dir, '/x/Other')).toBe(false);
  });
});

describe('databaseIsTooNew', () => {
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shared-profile-spec-'));
  });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  const createDatabase = (version: number) => {
    const db = new Database(path.join(dir, 'edgehill.db'));
    db.pragma(`user_version = ${version}`);
    db.close();
  };

  it('accepts a missing database and versions this build knows', () => {
    expect(databaseIsTooNew(dir)).toBe(false);
    createDatabase(DATABASE_VERSION);
    expect(databaseIsTooNew(dir)).toBe(false);
  });

  it('rejects a version from a newer app', () => {
    createDatabase(DATABASE_VERSION + 1);
    expect(databaseIsTooNew(dir)).toBe(true);
  });
});
