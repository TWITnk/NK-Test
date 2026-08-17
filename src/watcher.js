import { checkTarget } from './checkers/index.js';
import { notifyAll } from './notifiers/index.js';

function timestamp() {
  return new Date().toISOString();
}

function formatMessage(target, result) {
  const lines = [
    `🚨 VERFÜGBAR: ${target.name}`,
    target.url,
    `erkannt: ${timestamp()}`,
  ];
  if (result.raw !== undefined && result.raw !== null) {
    lines.push(`Wert: ${JSON.stringify(result.raw)}`);
  }
  return lines.join('\n');
}

function watchTarget(target, notifiers, { onTick } = {}) {
  const state = {
    wasAvailable: false,
    lastNotifiedAt: 0,
    consecutiveErrors: 0,
  };

  let stopped = false;

  async function tick() {
    if (stopped) return;
    const startedAt = Date.now();

    try {
      const result = await checkTarget(target);
      state.consecutiveErrors = 0;

      if (result.available) {
        const cooldownElapsed = Date.now() - state.lastNotifiedAt >= target.cooldownMs;
        if (!state.wasAvailable || cooldownElapsed) {
          console.log(`[${timestamp()}] [${target.name}] ✅ VERFÜGBAR - sende Benachrichtigung`);
          state.lastNotifiedAt = Date.now();
          await notifyAll(notifiers, formatMessage(target, result), { title: `Verfügbar: ${target.name}` });
        }
      } else if (state.wasAvailable) {
        console.log(`[${timestamp()}] [${target.name}] wieder ausverkauft`);
      }

      state.wasAvailable = result.available;
      onTick?.(target, { ok: true, available: result.available });
    } catch (err) {
      state.consecutiveErrors += 1;
      const level = state.consecutiveErrors >= target.maxConsecutiveErrorsBeforeWarning ? 'warn' : 'debug';
      if (level === 'warn') {
        console.warn(
          `[${timestamp()}] [${target.name}] ${state.consecutiveErrors} Fehler in Folge: ${err.message}`
        );
      }
      onTick?.(target, { ok: false, error: err });
    }

    if (stopped) return;
    const elapsed = Date.now() - startedAt;
    const delay = Math.max(0, target.intervalMs - elapsed);
    setTimeout(tick, delay);
  }

  tick();

  return () => {
    stopped = true;
  };
}

export function startWatchers(targets, notifiers, opts) {
  const stopFns = targets.map((target) => {
    console.log(`[${timestamp()}] Starte Überwachung: "${target.name}" (${target.mode}, alle ${target.intervalMs}ms)`);
    return watchTarget(target, notifiers, opts);
  });

  return () => stopFns.forEach((stop) => stop());
}
