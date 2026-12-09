import path from 'path';
import { pathToFileURL } from 'url';

import { app } from 'electron';

import { loggers } from '../../../logging/scopes';
import { BUNDLED_UI_SOURCE } from '../../../servers/common';
import { watch } from '../../../store';
import type { UiOverrideSource } from './uiOverride';
import { applyUiOverride } from './uiOverride';

// electron-builder copies build/web-ui to resources/web-ui.
const getBundledUiDir = () =>
  app.isPackaged
    ? path.join(process.resourcesPath, 'web-ui')
    : path.join(app.getAppPath(), 'build', 'web-ui');

const getBundledUiLabel = () => `${app.name} UI`;

const bundledUiSource: UiOverrideSource = {
  key: BUNDLED_UI_SOURCE,
  label: getBundledUiLabel(),
  load: async () => ({
    url: pathToFileURL(getBundledUiDir()).href,
    label: getBundledUiLabel(),
  }),
};

// Servers the bundled UI was applied to since start, or since the user switched it back on.
const appliedServerUrls = new Set<string>();

// Every workspace runs the bundled UI unless the user restored the server's own UI for it.
export const setupBundledUi = (): void => {
  watch(
    ({ servers }) => servers,
    (servers) => {
      const enabledUrls = servers
        .filter(({ isBundledUiDisabled }) => !isBundledUiDisabled)
        .map(({ url }) => url);

      for (const url of appliedServerUrls) {
        if (!enabledUrls.includes(url)) {
          appliedServerUrls.delete(url);
        }
      }

      for (const url of enabledUrls) {
        if (appliedServerUrls.has(url)) {
          continue;
        }
        appliedServerUrls.add(url);
        applyUiOverride(url, bundledUiSource).catch((error) =>
          loggers.ui.error(`Failed to apply the bundled UI to ${url}`, error)
        );
      }
    }
  );
};
