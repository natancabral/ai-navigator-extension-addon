import { registerJobs } from './jobs.js';

registerJobs();

const POPUP = 'panel.html?popup=1';
const ICONS = {
  normal: { 16: 'icons/icon-16.png', 32: 'icons/icon-32.png' },
  stealth: { 16: 'icons/blank-16.png', 32: 'icons/blank-32.png' },
};

// Side panel (default) or floating popup below the toolbar icon, chosen in Settings.
async function apply() {
  const { cfg } = await chrome.storage.local.get('cfg');
  const popup = cfg?.mode === 'popup';
  await chrome.action.setIcon({ path: cfg?.stealth ? ICONS.stealth : ICONS.normal });
  await chrome.action.setTitle({ title: cfg?.stealth ? '' : 'AI Navigator' });
  await chrome.action.setPopup({ popup: popup ? POPUP : '' });
  await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: !popup });
}

chrome.runtime.onInstalled.addListener(() => apply());
chrome.runtime.onStartup.addListener(() => apply());
chrome.storage.onChanged.addListener((changes, area) => { if (area === 'local' && changes.cfg) apply(); });
apply().catch(() => {});
