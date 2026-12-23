// Prepares a fresh e2e database and starts the production server on E2E_PORT (default 1401).
// Requires `npm run build` to have run first.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { connect } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const port = Number(process.env.E2E_PORT || 1401);

// Fail early if something already answers on the port, including a server bound to one loopback address only.
function answers(host) {
  return new Promise((resolve) => {
    const socket = connect(port, host);
    socket.on("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.on("error", () => resolve(false));
  });
}
if ((await Promise.all(["127.0.0.1", "::1"].map(answers))).includes(true)) {
  console.error(`Port ${port} is already in use. Stop that server or set E2E_PORT to another port.`);
  process.exit(1);
}

const dbFile = path.join(root, "data", "e2e.db");
for (const suffix of ["", "-wal", "-shm", "-journal"]) {
  if (existsSync(dbFile + suffix)) rmSync(dbFile + suffix);
}
const env = { ...process.env, DATABASE_URL: `file:${dbFile.replaceAll("\\", "/")}` };

function run(args) {
  const result = spawnSync("npx", args, { cwd: root, env, stdio: "inherit", shell: true });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run(["prisma", "migrate", "deploy"]);
run(["tsx", "e2e/seed.ts"]);

// Another run can take the port while the database is being prepared. `next start` then exits with EADDRINUSE
// without printing "Ready", which is what playwright.config.ts waits for, so the whole run fails.
const server = spawn("npm", ["run", "start", "--", "-p", String(port)], { cwd: root, env, stdio: "inherit", shell: true });
server.on("exit", (code) => process.exit(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => server.kill());
