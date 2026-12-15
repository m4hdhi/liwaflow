import path from "node:path";

const list = (value: string | undefined, fallback: string) =>
  (value?.trim() ? value : fallback).split(",").map(item => item.trim()).filter(Boolean);

export type Config = {
  port: number;
  databasePath: string;
  uploadDir: string;
  corsOrigins: string[];
  anthropicApiKey?: string;
  anthropicModel: string;
  managerInviteCode?: string;
  publicAppUrl: string;
  trustProxy: boolean;
  simulatorIntervalMs: number;
  logRequests: boolean;
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  return {
    port: Number(env.PORT) || 8788,
    databasePath: path.resolve(env.DATABASE_PATH || "./data/liwaflow.db"),
    uploadDir: path.resolve(env.UPLOAD_DIR || "./data/uploads"),
    corsOrigins: list(env.CORS_ORIGINS, "https://liwa-system.pagik.eu,http://localhost:3000"),
    anthropicApiKey: env.ANTHROPIC_API_KEY?.trim() || undefined,
    anthropicModel: env.ANTHROPIC_MODEL?.trim() || "claude-opus-5-5",
    managerInviteCode: env.MANAGER_INVITE_CODE?.trim() || undefined,
    publicAppUrl: (env.PUBLIC_APP_URL?.trim() || "https://liwa-system.pagik.eu").replace(/\/$/, ""),
    trustProxy: env.TRUST_PROXY === "1" || env.TRUST_PROXY === "true",
    simulatorIntervalMs: Number(env.SIMULATOR_INTERVAL_MS) || 4000,
    logRequests: env.LOG_REQUESTS !== "0",
  };
}
