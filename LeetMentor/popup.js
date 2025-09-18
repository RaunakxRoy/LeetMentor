document.addEventListener("DOMContentLoaded", async () => {
  const input = document.getElementById("apiKeyInput");
  const btn = document.getElementById("saveApiKeyBtn");

  const data = await chrome.storage.local.get("apiKey");
  if (data.apiKey) input.value = data.apiKey;

  btn.addEventListener("click", async () => {
    const key = input.value.trim();
    if (!key) return alert("API Key required!");
    await chrome.storage.local.set({ apiKey: key });
    alert("Saved!");
  });
});
