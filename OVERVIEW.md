My Paseo adds two small tools: quoting selected chat text and generating workspace titles.

On desktop and web, select text in a chat message and choose Quote to attach the passage to the current composer. The attachment is sent with your message. The title tool uses an agent to generate a workspace title from the first user message, using configurable instructions and an optional model override.

Paseo 0.17.5 or later is required. Text selection requires a desktop or web client and is unavailable when more than one chat is visible. Both tools can be enabled or disabled in settings. Title generation needs a configured metadata generation provider or a model override. Existing title-style settings are not imported; disable that plugin to avoid duplicate title generation.

The plugin reads selected chat text, the first user message, workspace identifiers, and the host's metadata generation configuration. When title generation is enabled, the prompt and first message are sent to the selected agent provider. Session IDs and metadata keys can be excluded with one regular expression per line. No additional account, token, or external service is required by the plugin itself.
