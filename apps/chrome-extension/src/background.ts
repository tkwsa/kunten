const PLAYGROUND_URL = chrome.runtime.getURL("playground.html");

chrome.action.onClicked.addListener(function () {
  void chrome.tabs.create({ url: PLAYGROUND_URL });
});
