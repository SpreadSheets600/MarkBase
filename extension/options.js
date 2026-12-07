const input = document.getElementById("folder");

chrome.storage.local.get("inboxFolder").then(({ inboxFolder }) => {
  input.value = inboxFolder || "";
});

input.addEventListener("change", async () => {
  const res = await chrome.runtime.sendMessage({ type: "set-inbox", inbox: input.value.trim() });
  if (res?.ok) input.value = res.inbox;
});
