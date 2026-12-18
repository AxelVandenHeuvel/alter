import { defineConfig } from 'wxt';
import { stripDarkReaderPageScript } from './build/strip-darkreader-page-script';

// E2E builds pre-grant host access (the permission prompt can't be clicked in
// automation) and enable the scripted fake model provider. Eval builds pre-grant
// host access too, but talk to the real model (scripts/eval).
const isE2E = process.env.ALTER_E2E === '1';
const isEval = process.env.ALTER_EVAL === '1';
const isStore = process.env.ALTER_STORE === '1';
if (isStore && (isE2E || isEval)) throw new Error('Store builds cannot use test or evaluation permissions.');
const preGranted = isE2E || isEval;

export default defineConfig({
  srcDir: 'src',
  outDir: isE2E ? '.output-e2e' : isEval ? '.output-eval' : '.output',
  modules: ['@wxt-dev/module-react'],
  // What people download from each GitHub release.
  zip: { artifactTemplate: isStore ? 'alter-store-{{version}}.zip' : 'alter-{{version}}.zip' },
  hooks: {
    'vite:build:extendConfig'(entrypoints, config) {
      // WXT runs separate builds for the panel, worker and content scripts.
      const group = entrypoints.map((entry) => entry.name).sort().join('-');
      config.build ??= {};
      config.build.license = { fileName: `licenses/${group}.md` };
    },
  },
  vite: () => ({
    plugins: [stripDarkReaderPageScript()],
    define: {
        'import.meta.env.ALTER_E2E': JSON.stringify(isE2E),
        'import.meta.env.ALTER_STORE': JSON.stringify(isStore),
      },
    // Extension bundles load from disk, so chunk size doesn't affect load time much.
    build: { chunkSizeWarningLimit: 1500 },
  }),
  manifest: {
    name: 'Alter',
    description: 'Describe a change to a website, preview it on the page, and save it for every visit.',
    // userScripts.execute (previews) arrived in Chrome 135, and the "Allow User Scripts" switch in 138.
    minimum_chrome_version: '138',
    permissions: ['activeTab', 'storage', 'scripting', 'userScripts', 'contextMenus', 'webNavigation'],
    optional_host_permissions: ['*://*/*'],
    // <all_urls> also stands in for activeTab, which only a real click on the toolbar icon grants.
    ...(preGranted ? { host_permissions: ['<all_urls>'] } : {}),
    action: { default_title: 'Open Alter' },
    commands: {
      'toggle-alter': {
        suggested_key: { default: 'Ctrl+Shift+Y', mac: 'Command+Shift+Y' },
        description: 'Open or close Alter on this page',
      },
    },
    // The floating panel is this extension page in a frame on the site. The dynamic URL
    // changes every session, so sites can't use it to detect that Alter is installed.
    web_accessible_resources: [
      { resources: ['panel.html', 'chunks/*', 'assets/*', 'icon/*'], matches: ['http://*/*', 'https://*/*'], use_dynamic_url: true },
    ],
  },
});
