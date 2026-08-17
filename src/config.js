import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config();

const rootDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

export function loadConfig(configPath) {
  const resolvedPath = configPath
    ? path.resolve(configPath)
    : path.join(rootDir, 'config.json');

  if (!existsSync(resolvedPath)) {
    throw new Error(
      `Config nicht gefunden: ${resolvedPath}\n` +
        `Kopiere config.example.json nach config.json und trage deine Ziel-Shops ein.`
    );
  }

  const raw = readFileSync(resolvedPath, 'utf-8');
  const config = JSON.parse(raw);

  if (!Array.isArray(config.targets) || config.targets.length === 0) {
    throw new Error('Config enthält keine "targets" zum Beobachten.');
  }

  const defaults = config.defaults ?? {};
  config.targets = config.targets.map((target, index) => ({
    intervalMs: defaults.intervalMs ?? 2000,
    cooldownMs: defaults.cooldownMs ?? 120000,
    requestTimeoutMs: defaults.requestTimeoutMs ?? 8000,
    userAgent: defaults.userAgent,
    method: 'GET',
    ...target,
    id: target.id ?? `${index}-${target.name ?? 'target'}`,
  }));

  config.defaults = defaults;
  return config;
}
