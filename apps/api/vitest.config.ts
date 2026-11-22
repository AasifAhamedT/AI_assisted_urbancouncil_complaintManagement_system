import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    env: {
      NODE_ENV: "test",
      MYSQL_HOST: "127.0.0.1", MYSQL_USER: "test-user", MYSQL_PASSWORD: "test-password",
      JWT_ACCESS_SECRET: "phase18-test-access-secret-at-least-32-characters",
      JWT_REFRESH_SECRET: "phase18-test-refresh-secret-at-least-32-characters",
      AI_CLASSIFIER_BASE_URL: "http://127.0.0.1:8001", RAG_BASE_URL: "http://127.0.0.1:8002",
      AI_CLASSIFIER_SERVICE_TOKEN: "phase18-test-classifier-service-token-32-characters",
      RAG_SERVICE_TOKEN: "phase18-test-rag-service-token-32-characters"
    },
    exclude: ["**/node_modules/**", "**/dist/**", "**/.git/**"]
  }
});

