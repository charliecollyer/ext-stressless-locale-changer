importScripts('sites.js');

chrome.commands.onCommand.addListener(async (command) => {
  if (command === "jump-aem-live") { await jumpAemLive(); return; }
  if (command !== "open-switcher-global") return;
  try {
    await chrome.action.openPopup();
  } catch {
    // openPopup() is unavailable on Chrome 118-126 and when Chrome isn't focused.
    // Open popup.html as a standalone window instead, passing the active tab's
    // context so popup.js knows which tab to read from and navigate.
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    const params = new URLSearchParams();
    if (tab?.url) params.set("tabUrl", tab.url);
    if (tab?.id != null) params.set("tabId", String(tab.id));
    if (tab?.windowId != null) params.set("windowId", String(tab.windowId));
    const qs = params.toString();
    await chrome.windows.create({
      url: chrome.runtime.getURL("popup.html") + (qs ? "?" + qs : ""),
      type: "popup",
      width: 380,
      height: 640,
    });
  }
});

// Keyboard shortcut: AEM page → site, or site → AEM Universal Editor, like the old bookmarklet.
// If it can't, show "!" on the toolbar icon with the reason as its tooltip for a few seconds.
async function jumpAemLive() {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (!tab) return;
  const ctx = Sites.getPageContext(tab?.url || "");
  const action = ctx && ctx.actions.find(a => a.id === "open-live" || a.id === "open-aem");
  if (action && action.url) {
    if (action.newTab) await chrome.tabs.create({ url: action.url, index: tab.index + 1 });
    else await chrome.tabs.update(tab.id, { url: action.url });
    return;
  }
  const reason = action?.error || "This isn't a page the switcher knows about in AEM or on a brand site.";
  await chrome.action.setBadgeBackgroundColor({ color: "#e06c75", tabId: tab.id });
  await chrome.action.setBadgeText({ text: "!", tabId: tab.id });
  await chrome.action.setTitle({ title: reason, tabId: tab.id });
  setTimeout(() => {
    chrome.action.setBadgeText({ text: "", tabId: tab.id });
    chrome.action.setTitle({ title: "", tabId: tab.id });
  }, 5000);
}
