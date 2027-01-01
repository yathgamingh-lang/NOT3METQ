const input = document.getElementById('apiKey');
const status = document.getElementById('status');

chrome.storage.local.get('geminiApiKey').then(({ geminiApiKey }) => {
  if (typeof geminiApiKey === 'string' && geminiApiKey) status.textContent = 'A key is saved locally (value hidden).';
});

document.getElementById('save').addEventListener('click', async () => {
  const key = input.value.trim();
  if (!/^AIza[0-9A-Za-z_-]{20,}$/.test(key)) {
    status.textContent = 'Enter a valid-looking Google AI Studio API key.';
    return;
  }
  await chrome.storage.local.set({ geminiApiKey: key });
  input.value = '';
  status.textContent = 'Gemini API key saved in this Chrome profile.';
});

document.getElementById('clear').addEventListener('click', async () => {
  await chrome.storage.local.remove('geminiApiKey');
  input.value = '';
  status.textContent = 'Saved Gemini API key cleared.';
});
