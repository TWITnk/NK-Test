export function createDiscordNotifier(cfg) {
  const webhookUrl = process.env[cfg.webhookUrlEnv ?? 'DISCORD_WEBHOOK_URL'];

  if (!webhookUrl) {
    throw new Error('Discord notifier aktiviert, aber DISCORD_WEBHOOK_URL fehlt in .env');
  }

  return {
    name: 'discord',
    async send(message) {
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: message }),
      });

      if (!res.ok) {
        const body = await res.text();
        throw new Error(`Discord Webhook Fehler ${res.status}: ${body}`);
      }
    },
  };
}
