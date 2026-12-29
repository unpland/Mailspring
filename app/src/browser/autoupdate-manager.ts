/* eslint global-require: 0*/
import { dialog, nativeImage } from 'electron';
import { EventEmitter } from 'events';
import path from 'path';
import fs from 'fs';
import { localized } from '../intl';

let autoUpdater = null;

const IdleState = 'idle';
const CheckingState = 'checking';
const DownloadingState = 'downloading';
const UpdateAvailableState = 'update-available';
const NoUpdateAvailableState = 'no-update-available';
const UnsupportedState = 'unsupported';
const ErrorState = 'error';

// Written into package.json by our release workflow and empty in every other build. A local build is
// not signed with the release certificate, so Squirrel.Mac would reject each update it downloads.
// The official update server is never used: it would replace this app with official Mailspring.
const { updateFeedURL } = require('../../package.json');

export default class AutoUpdateManager extends EventEmitter {
  state = IdleState;
  version: string;
  config: import('../config').default;
  specMode: boolean;
  feedURL: string;
  releaseNotes: string;
  releaseVersion: string;

  constructor(
    version: string,
    config: import('../config').default,
    specMode: boolean,
    feedURL: string = updateFeedURL
  ) {
    super();

    this.version = version;
    this.config = config;
    this.specMode = specMode;
    this.feedURL = feedURL;

    setTimeout(() => this.setupAutoUpdater(), 0);
  }

  setupAutoUpdater() {
    if (process.platform !== 'darwin' || !this.feedURL) {
      this.setState(UnsupportedState);
      return;
    }
    autoUpdater = require('electron').autoUpdater;

    autoUpdater.on('error', (error) => {
      if (this.specMode) return;
      console.error(`Error Downloading Update: ${error.message}`);
      this.setState(ErrorState);
    });

    autoUpdater.setFeedURL({ url: this.feedURL, serverType: 'json' });

    autoUpdater.on('checking-for-update', () => {
      this.setState(CheckingState);
    });

    autoUpdater.on('update-not-available', () => {
      this.setState(NoUpdateAvailableState);
    });

    autoUpdater.on('update-available', () => {
      this.setState(DownloadingState);
    });

    autoUpdater.on(
      'update-downloaded',
      (_event: Electron.Event, releaseNotes: string, releaseVersion: string) => {
        this.releaseNotes = releaseNotes;
        this.releaseVersion = releaseVersion;
        this.setState(UpdateAvailableState);
        this.emitUpdateAvailableEvent();
      }
    );

    this.checkAutomatically();
    setInterval(this.checkAutomatically, 1000 * 60 * 30);
  }

  // People pinned to an older build (eg: the last release for their OS version) turn this off.
  // "Check for Updates" in the menu still checks and installs.
  checkAutomatically = () => {
    if (this.config.get('core.updates.checkAutomatically') === false) {
      return;
    }
    if ([UpdateAvailableState, UnsupportedState].includes(this.state)) {
      return;
    }
    this.check({ hidePopups: true });
  };

  emitUpdateAvailableEvent() {
    if (!this.releaseVersion) {
      return;
    }
    global.application.windowManager.sendToAllWindows(
      'update-available',
      {},
      this.getReleaseDetails()
    );
  }

  setState(state: string) {
    if (this.state === state) {
      return;
    }
    this.state = state;
    this.emit('state-changed', this.state);
  }

  getState() {
    return this.state;
  }

  getReleaseDetails() {
    return {
      releaseVersion: this.releaseVersion,
      releaseNotes: this.releaseNotes,
    };
  }

  check({ hidePopups }: { hidePopups?: boolean } = {}) {
    if (!autoUpdater) return;
    if (!hidePopups) {
      autoUpdater.once('update-not-available', this.onUpdateNotAvailable);
      autoUpdater.once('error', this.onUpdateError);
    }
    autoUpdater.checkForUpdates();
  }

  install() {
    autoUpdater.quitAndInstall();
  }

  dialogIcon() {
    const iconPath = path.join(
      global.application.resourcePath,
      'static',
      'images',
      'mailspring.png'
    );
    if (!fs.existsSync(iconPath)) return undefined;
    return nativeImage.createFromPath(iconPath);
  }

  onUpdateNotAvailable = () => {
    autoUpdater.removeListener('error', this.onUpdateError);
    dialog.showMessageBox({
      type: 'info',
      buttons: [localized('OK')],
      icon: this.dialogIcon(),
      message: localized('No update available.'),
      title: localized('No update available.'),
      detail: localized(`You're running the latest version of Mailspring (%@).`, this.version),
    });
  };

  onUpdateError = (event: Electron.Event, message: string) => {
    autoUpdater.removeListener('update-not-available', this.onUpdateNotAvailable);
    dialog.showMessageBox({
      type: 'warning',
      buttons: [localized('OK')],
      icon: this.dialogIcon(),
      message: localized('There was an error checking for updates.'),
      title: localized('Update Error'),
      detail: message,
    });
  };
}
