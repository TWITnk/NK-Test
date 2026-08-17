import { createTelegramNotifier } from './telegram.js';
import { createNtfyNotifier } from './ntfy.js';
import { createDiscordNotifier } from './discord.js';
import { createConsoleNotifier } from './console.js';

const FACTORIES = {
  telegram: createTelegramNotifier,
  ntfy: createNtfyNotifier,
  discord: createDiscordNotifier,
  console: createConsoleNotifier,
};

export function buildNotifiers(notifiersConfig = {}) {
  const notifiers = [];

  for (const [key, cfg] of Object.entries(notifiersConfig)) {
    if (!cfg?.enabled) continue;
    const factory = FACTORIES[key];
    if (!factory) {
      console.warn(`[notifiers] Unbekannter Notifier "${key}" wird ignoriert.`);
      continue;
    }
    notifiers.push(factory(cfg));
  }

  if (notifiers.length === 0) {
    console.warn('[notifiers] Kein Notifier aktiviert - du wirst NICHT benachrichtigt. Prüfe config.json.');
  }

  return notifiers;
}

export async function notifyAll(notifiers, message, opts) {
  const results = await Promise.allSettled(notifiers.map((n) => n.send(message, opts)));
  results.forEach((result, i) => {
    if (result.status === 'rejected') {
      console.error(`[notifiers] ${notifiers[i].name} fehlgeschlagen:`, result.reason?.message ?? result.reason);
    }
  });
}
