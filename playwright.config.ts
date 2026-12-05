import { defineConfig, devices } from "@playwright/test";

// Set E2E_PORT to run the browser tests of two worktrees at the same time. e2e/serve.mjs reads it too.
const port = Number(process.env.E2E_PORT || 1401);

export default defineConfig({
  testDir: "e2e",
  reporter: "list",
  use: { baseURL: `http://localhost:${port}` },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // `npm run build` must have run first: serve.mjs starts the production server on a seeded e2e database.
  webServer: {
    command: "node e2e/serve.mjs",
    // Wait for our own server to say it is listening. Do not add `url` or `port`: Playwright would then accept
    // a response from any server on that port, such as one started by another worktree.
    wait: { stdout: /Ready in/ },
    timeout: 120_000,
  },
});
