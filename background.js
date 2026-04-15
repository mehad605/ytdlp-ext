// background.js — service worker
// Relays messages between content script and popup,
// and persists the last generated command.

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'COMMAND_GENERATED') {
    chrome.storage.local.set({
      lastCommand: msg.command,
      lastStartTime: msg.startTime,
      lastStopTime: msg.stopTime
    });
  }
  return false;
});
