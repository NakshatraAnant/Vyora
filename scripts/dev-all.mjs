/**
 * One command for local development: starts the embedded Postgres (PGlite) server,
 * applies migrations, seeds if needed, then runs the Vite dev server on :8080.
 *   npm run dev:all
 */
import { spawn } from "node:child_process";
import net from "node:net";

const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const run = (args, opts = {}) =>
  spawn(npm, args, { stdio: "inherit", shell: process.platform === "win32", ...opts });
const waitForPort = (port, ms = 30_000) =>
  new Promise((resolve, reject) => {
    const until = Date.now() + ms;
    const tryOnce = () => {
      const s = net.connect(port, "127.0.0.1");
      s.once("connect", () => (s.end(), resolve()));
      s.once("error", () =>
        Date.now() > until ? reject(new Error(`Port ${port} not ready`)) : setTimeout(tryOnce, 300),
      );
    };
    tryOnce();
  });
const exec = (args) =>
  new Promise((res, rej) =>
    run(args).on("exit", (c) => (c === 0 ? res() : rej(new Error(`${args.join(" ")} failed`)))),
  );

// Two servers on one data folder can damage it, so use the database that is already running.
const alreadyRunning = await new Promise((resolve) => {
  const s = net.connect(54329, "127.0.0.1");
  s.once("connect", () => (s.end(), resolve(true)));
  s.once("error", () => resolve(false));
});
if (alreadyRunning) console.log("Using the database already running on port 54329.");
const db = alreadyRunning ? null : run(["run", "db:start"]);
const stop = () => {
  db?.kill();
  process.exit();
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);

await waitForPort(54329);
await exec(["run", "db:migrate"]);
await exec(["run", "db:seed"]);
const web = run(["run", "dev"]);
web.on("exit", stop);
