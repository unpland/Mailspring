import AutoUpdateManager from '../src/browser/autoupdate-manager';

describe('AutoUpdateManager', function () {
  beforeEach(function () {
    this.checkAutomatically = undefined;
    this.specMode = true;
    this.config = {
      set: jasmine.createSpy('config.set'),
      get: (key) => {
        if (key === 'core.updates.checkAutomatically') {
          return this.checkAutomatically;
        }
      },
    };
  });

  it('has no updates in builds that were not made by the release workflow', function () {
    const m = new AutoUpdateManager('3.222.1', this.config, this.specMode);
    m.setupAutoUpdater();
    expect(m.feedURL).toEqual('');
    expect(m.getState()).toEqual('unsupported');
    expect(() => m.check()).not.toThrow();
  });

  describe('checkAutomatically', function () {
    beforeEach(function () {
      this.m = new AutoUpdateManager('3.222.1', this.config, this.specMode);
      spyOn(this.m, 'check');
    });

    it('checks when the preference is unset or on', function () {
      this.m.checkAutomatically();
      this.checkAutomatically = true;
      this.m.checkAutomatically();
      expect(this.m.check.calls.length).toEqual(2);
    });

    it('does not check when the preference is off', function () {
      this.checkAutomatically = false;
      this.m.checkAutomatically();
      expect(this.m.check).not.toHaveBeenCalled();
    });

    it('does not check again once an update is ready to install', function () {
      this.m.setState('update-available');
      this.m.checkAutomatically();
      expect(this.m.check).not.toHaveBeenCalled();
    });
  });
});
