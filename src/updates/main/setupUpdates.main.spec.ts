import fs from 'fs';

// eslint-disable-next-line import/order
import { UPDATES_READY } from '../actions';

const listeners = new Map<string, Function>();
const select = jest.fn();
const dispatch = jest.fn();
// Mirrors electron-updater: the constructor allows prereleases when the
// running version has a prerelease id, and the `channel` setter always
// turns `allowDowngrade` on.
const autoUpdater = {
  logger: null as unknown,
  autoDownload: false,
  allowPrerelease: true,
  allowDowngrade: false,
  _channel: null as string | null,
  get channel(): string | null {
    return this._channel;
  },
  set channel(value: string | null) {
    this._channel = value;
    this.allowDowngrade = true;
  },
  checkForUpdates: jest.fn(async () => undefined),
  checkForUpdatesAndNotify: jest.fn(async () => undefined),
  quitAndInstall: jest.fn(),
  downloadUpdate: jest.fn(async () => undefined),
  on: jest.fn(),
  once: jest.fn(),
  addListener: jest.fn(),
  removeListener: jest.fn(),
  removeAllListeners: jest.fn(),
  updateConfigPath: '',
};

jest.mock('fs', () => ({
  promises: {
    readFile: jest.fn(async () => '{}'),
  },
}));

jest.mock('electron', () => ({
  app: {
    getAppPath: jest.fn(() => '/app'),
    getPath: jest.fn(() => '/userData'),
    isPackaged: true,
    on: jest.fn(),
  },
  powerMonitor: {
    on: jest.fn(),
  },
  BrowserWindow: {
    getAllWindows: jest.fn(() => []),
    getFocusedWindow: jest.fn(() => null),
  },
  autoUpdater: {
    on: jest.fn(),
  },
}));

jest.mock('electron-updater', () => ({
  autoUpdater,
}));

jest.mock('../../store', () => ({
  select: (...args: unknown[]) => select(...args),
  dispatch: (...args: unknown[]) => dispatch(...args),
  listen: (type: string, fn: Function) => {
    listeners.set(type, fn);
    return () => listeners.delete(type);
  },
}));

jest.mock('../../ui/main/dialogs', () => ({
  askUpdateInstall: jest.fn(async () => 0),
  AskUpdateInstallResponse: { INSTALL_UPDATE_AND_RESTART: 0 },
  warnAboutInstallUpdateLater: jest.fn(),
  warnAboutUpdateDownload: jest.fn(),
  warnAboutUpdateSkipped: jest.fn(),
}));

// Must stay below the `autoUpdater` const and jest.mock('electron-updater', ...)
// above: importing '../main' pulls in electron-updater, whose mock factory
// closes over `autoUpdater` — hoisting this import breaks that initialization order.
// eslint-disable-next-line import/first
import { setupUpdates } from '../main';

describe('updates/setupUpdates', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    listeners.clear();
    select.mockImplementation((selector: any) =>
      selector({
        isUpdatingEnabled: true,
        doCheckForUpdatesOnStartup: true,
        skippedUpdateVersion: null,
        isReportEnabled: false,
        isFlashFrameEnabled: true,
        isHardwareAccelerationEnabled: true,
        isInternalVideoChatWindowEnabled: true,
        isVideoCallScreenCaptureFallbackEnabled: false,
        updateChannel: 'latest',
      })
    );
    (fs.promises.readFile as jest.Mock).mockResolvedValue('{}');
  });

  it('never self-updates or offers a store update', async () => {
    await setupUpdates();

    expect(dispatch).toHaveBeenCalledWith(
      expect.objectContaining({
        type: UPDATES_READY,
        payload: expect.objectContaining({
          isUpdatingAllowed: false,
          updateStore: null,
        }),
      })
    );
    expect(autoUpdater.addListener).not.toHaveBeenCalled();
    expect(autoUpdater.checkForUpdates).not.toHaveBeenCalled();
  });
});
