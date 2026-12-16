My Paseo adds chat screenshots, quotes, automatic workspace titles, and desktop layout adjustments.

On desktop and web, use the camera in the workspace header to select messages from the active chat. Click the checklist icon on a message to select it and every message after it. Click Undo to restore your previous selection. The panel reads the chat timeline and renders Markdown locally. Copy the image or save a PNG. Tool calls, reasoning entries and Artideck monitor notices are excluded. Check the preview for private details in the text before sharing. Git installations need npm to install the locked Markdown parser.

On desktop and web, select text in a chat message and choose Quote to attach the passage to the current composer. The attachment is sent with your message. The title tool uses an agent to generate a workspace title from the first user message. Titles default to Simplified Chinese, and you can change the instructions or override the model.

On Paseo 0.21 desktop, Compact left sidebar shows simple navigation items as icons to the right of the + button. Extra icons wrap below. The right sidebar expands with the window to preserve the chat width. Terminal padding defaults to 8 pixels on all four sides. Set it to 0 in **My Paseo → Terminal** to remove the padding.

Paseo 0.17.5 or later is required. Text selection is unavailable when more than one chat is visible. The plugin settings include switches for quoting, titles and desktop layout adjustments. If you leave the model override empty, the title tool uses the host's metadata generation models when available. Otherwise, it tries a preferred model from an enabled provider, then the workspace agent's provider. Disable the separate title-style plugin to avoid duplicate title generation.

The plugin reads selected chat text, the first user message, workspace identifiers, and the host's metadata generation configuration. When title generation is enabled, the prompt and first message are sent to the selected agent provider. Session IDs and metadata keys can be excluded with one regular expression per line. No additional account, token, or external service is required by the plugin itself.
