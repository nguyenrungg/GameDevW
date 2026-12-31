// Serves the release build and the game server on one port. Run `npm run build` first.
import { existsSync } from "node:fs";

process.env.STATIC_DIR ??= "packages/client/dist";
if (!existsSync(`${process.env.STATIC_DIR}/index.html`)) {
  console.error("No build found. Run: npm run build");
  process.exit(1);
}
await import("../packages/server/src/main.ts");
