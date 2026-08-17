export function createNtfyNotifier(cfg) {
  const server = cfg.server ?? 'https://ntfy.sh';
  const topic = cfg.topic;

  if (!topic) {
    throw new Error('ntfy notifier aktiviert, aber "topic" fehlt in der Config.');
  }

  return {
    name: 'ntfy',
    async send(message, { title } = {}) {
      const res = await fetch(`${server.replace(/\/$/, '')}/${topic}`, {
        method: 'POST',
        headers: {
          Title: title ?? 'Produkt verfuegbar',
          Priority: cfg.priority ?? 'urgent',
          Tags: 'rotating_light',
        },
        body: message,
      });

      if (!res.ok) {
        const body = await res.text();
        throw new Error(`ntfy Fehler ${res.status}: ${body}`);
      }
    },
  };
}
