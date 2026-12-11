// Backwards-compatible entrypoint that redirects logs to stderr and boots the MCP server.
console.log = (...args: unknown[]) => console.error(...args);
console.info = (...args: unknown[]) => console.error(...args);

import "./index.js";
