import { registerJobs } from './jobs.js';

registerJobs();

const POPUP = 'panel.html?popup=1';
const ICONS = {
  normal: { 16: 'icons/icon-16.png', 32: 'icons/icon-32.png' },
  stealth: { 16: 'icons/blank-16.png', 32: 'icons/blank-32.png' },
};

// Sidebar (default) or floating popup below the toolbar icon, chosen in Settings.
async function apply() {
  const { cfg } = await browser.storage.local.get('cfg');
  await browser.action.setPopup({ popup: cfg?.mode === 'popup' ? POPUP : '' });
  await browser.action.setIcon({ path: cfg?.stealth ? ICONS.stealth : ICONS.normal });
  await browser.action.setTitle({ title: cfg?.stealth ? '' : 'AI Navigator' });
}

// Only fires when no popup is set.
browser.action.onClicked.addListener(() => browser.sidebarAction.toggle());
browser.runtime.onInstalled.addListener(() => apply());
browser.runtime.onStartup.addListener(() => apply());
browser.storage.onChanged.addListener((changes, area) => { if (area === 'local' && changes.cfg) apply(); });
apply().catch(() => {});
