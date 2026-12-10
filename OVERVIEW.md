My Paseo adds chat quotes, automatic workspace titles, and desktop layout adjustments.

On desktop and web, select text in a chat message and choose Quote to attach the passage to the current composer. The attachment is sent with your message. The title tool uses an agent to generate a workspace title from the first user message. Titles default to Simplified Chinese, and you can change the instructions or override the model.

In the desktop app, simple sidebar navigation items share a row when there is room. Set terminal padding in **My Paseo → Terminal**. The pixel value applies to all four sides, and 0 restores the original layout. The desktop layout changes were tested on Paseo 0.20.3.

Paseo 0.17.5 or later is required. Text selection is unavailable when more than one chat is visible. You can turn quotes and title generation on or off in settings. If you leave the model override empty, the title tool uses the host's metadata generation models when available. Otherwise, it tries a preferred model from an enabled provider, then the workspace agent's provider. Disable the separate title-style plugin to avoid duplicate title generation.

The plugin reads selected chat text, the first user message, workspace identifiers, and the host's metadata generation configuration. When title generation is enabled, the prompt and first message are sent to the selected agent provider. Session IDs and metadata keys can be excluded with one regular expression per line. No additional account, token, or external service is required by the plugin itself.
