export function createTelegramNotifier(cfg) {
  const token = process.env[cfg.botTokenEnv ?? 'TELEGRAM_BOT_TOKEN'];
  const chatId = process.env[cfg.chatIdEnv ?? 'TELEGRAM_CHAT_ID'];

  if (!token || !chatId) {
    throw new Error('Telegram notifier aktiviert, aber TELEGRAM_BOT_TOKEN/TELEGRAM_CHAT_ID fehlen in .env');
  }

  return {
    name: 'telegram',
    async send(message) {
      const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: message,
          disable_web_page_preview: false,
        }),
      });

      if (!res.ok) {
        const body = await res.text();
        throw new Error(`Telegram API Fehler ${res.status}: ${body}`);
      }
    },
  };
}
