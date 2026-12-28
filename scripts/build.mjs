/**
 * Production build. NODE_ENV is set here because Vite otherwise takes it from .env, and
 * NODE_ENV=development there produces a build whose pages all fail with "jsxDEV is not a function".
 */
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const vite = fileURLToPath(new URL("../node_modules/vite/bin/vite.js", import.meta.url));
const r = spawnSync(process.execPath, [vite, "build", ...process.argv.slice(2)], {
  stdio: "inherit",
  env: { ...process.env, NODE_ENV: "production" },
});
process.exit(r.status ?? 1);
