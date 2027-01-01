import { defineConfig, devices } from "@playwright/test";
import { product } from "./product.config.ts";

const port = Number(process.env.TEST_PORT ?? product.port + 100);
const baseURL = `http://127.0.0.1:${port}`;
// Set PW_CHANNEL=chrome to use an installed Chrome instead of `npx playwright install chromium`.
const channel = process.env.PW_CHANNEL;

export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  timeout: 60_000,
  use: { baseURL, channel, trace: "retain-on-failure" },
  projects: [
    { name: "laptop", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 }, channel } },
    { name: "phone", use: { ...devices["Pixel 7"], viewport: { width: 360, height: 740 }, channel } },
  ],
  webServer: {
    // A real production build on an empty database. PW_BUILT=1 skips the build when it is fresh.
    command: `rm -rf .e2e-data && ${process.env.PW_BUILT ? "" : "npm run build && "}npm start`,
    url: `${baseURL}/api/health`,
    timeout: 240_000,
    reuseExistingServer: false,
    env: { DATA_DIR: ".e2e-data", PORT: String(port), APP_URL: baseURL, NEXT_DIST: ".next-e2e", SMTP_URL: "" },
  },
});
