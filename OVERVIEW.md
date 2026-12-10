My Paseo adds chat quotes, automatic workspace titles, and desktop layout adjustments.

On desktop and web, select text in a chat message and choose Quote to attach the passage to the current composer. The attachment is sent with your message. The title tool uses an agent to generate a workspace title from the first user message. Titles default to Simplified Chinese, and you can change the instructions or override the model.

In the desktop app, simple sidebar navigation items share a row when there is room. The right sidebar expands with the window to preserve the chat width. Terminal padding defaults to 8 pixels on all four sides. Set it to 0 in **My Paseo → Terminal** to remove the padding. The desktop layout changes were tested on Paseo 0.20.3.

Paseo 0.17.5 or later is required. Text selection is unavailable when more than one chat is visible. Each feature has a switch in the plugin settings. If you leave the model override empty, the title tool uses the host's metadata generation models when available. Otherwise, it tries a preferred model from an enabled provider, then the workspace agent's provider. Disable the separate title-style plugin to avoid duplicate title generation.

The plugin reads selected chat text, the first user message, workspace identifiers, and the host's metadata generation configuration. When title generation is enabled, the prompt and first message are sent to the selected agent provider. Session IDs and metadata keys can be excluded with one regular expression per line. No additional account, token, or external service is required by the plugin itself.
