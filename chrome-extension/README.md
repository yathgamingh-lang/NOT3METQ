# NOT3METQ Chrome Companion

A Manifest V3 Chrome extension that summarizes the active webpage using the Google Gemini API.

## Package ZIP

The repository's **Package NOT3METQ Chrome Companion** GitHub Actions workflow can be run manually. Download its `NOT3METQ-Chrome-Companion` artifact and extract it before loading the folder unpacked in Chrome.

## Install locally

1. Open Chrome's Extensions page.
2. Turn on Developer mode.
3. Choose **Load unpacked**.
4. Select this `chrome-extension` folder.
5. Open the extension's options and enter your Google AI Studio Gemini API key.

## Use

Open a webpage and click the NOT3METQ extension icon, then choose **Summarize current page**. The extension reads the active tab only after that click, truncates extracted text to 18,000 characters, and sends the text to Google's Gemini API. It does not read tabs in the background or upload page content automatically.

The API key is stored in Chrome's local extension storage for the current browser profile. Clearing extension data or uninstalling the extension may remove it. Do not share the key or commit it to source control.

## Limits

- This is a page-summary companion, not a Chrome account OAuth integration.
- It does not control Chrome settings, passwords, bookmarks, or other accounts.
- Some protected pages (such as browser-internal pages and the Chrome Web Store) do not allow script injection.
- Gemini model availability, API quotas, key restrictions, and Google policies apply.
- Review the page content before sending it. Do not submit private or sensitive page content unless you are authorized to do so.
