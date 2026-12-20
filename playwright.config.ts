import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "e2e",
  timeout: 120000,
  workers: 1,
  use: { baseURL: "http://127.0.0.1:4186" },
  webServer: {
    command:
      "npm run build && rm -f /tmp/mirton-e2e.db /tmp/mirton-e2e.db-wal /tmp/mirton-e2e.db-shm && PORT=4186 APP_URL=http://127.0.0.1:4186 MIRTON_DB=/tmp/mirton-e2e.db PIX_KEY=imobiliaria@exemplo.com.br node dist/main.js",
    url: "http://127.0.0.1:4186/api/health",
    reuseExistingServer: false,
    timeout: 180000,
  },
});
