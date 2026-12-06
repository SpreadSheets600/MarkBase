const input = document.getElementById("folder");

chrome.storage.local.get("inboxFolder").then(({ inboxFolder }) => {
  input.value = inboxFolder || "";
});

input.addEventListener("change", () => {
  chrome.storage.local.set({ inboxFolder: input.value.trim() });
});
