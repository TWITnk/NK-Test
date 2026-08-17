# Stock Watcher

Beobachtet einen oder mehrere Online-Shops auf ein bestimmtes Produkt und schickt
**sofort** eine Push-Benachrichtigung (Telegram / ntfy / Discord), sobald es
verfügbar wird. Gedacht für Produkte, die nur für wenige Sekunden auf Lager sind.

## Wie es funktioniert

1. Für jedes konfigurierte Ziel (`targets` in `config.json`) läuft eine eigene
   Polling-Schleife mit eigenem Intervall (Standard: alle 1-3 Sekunden).
2. Jeder Tick prüft entweder:
   - `mode: "json"` – die interne JSON-API des Shops (schnellste, zuverlässigste
     Variante, kein HTML-Parsing nötig),
   - `mode: "html"` – die Produktseite per HTML-Fetch + CSS-Selector/Text-Heuristik,
   - `mode: "regex"` – ein Regex gegen die rohe Antwort (z. B. für in HTML
     eingebettete JSON-Fragmente).
3. Wechselt der Status von "nicht verfügbar" auf "verfügbar", werden alle
   aktivierten Notifier parallel ausgelöst. Ein Cooldown verhindert Spam,
   solange das Produkt verfügbar bleibt.
4. Fehler (Timeouts, 4xx/5xx, Netzwerkfehler) killen die Schleife nicht –
   sie wird einfach beim nächsten Intervall erneut versucht.

## Setup

```bash
npm install
cp config.example.json config.json
cp .env.example .env
```

`config.json` und `.env` sind in `.gitignore` – deine Shop-Ziele und Tokens
landen nicht im Repo.

### 1. Den richtigen Endpoint finden (wichtig für Geschwindigkeit!)

Am schnellsten und stabilsten ist **immer** die interne API des Shops, nicht
die HTML-Seite:

1. Produktseite im Browser öffnen, DevTools -> Tab **Network** -> Filter
   **Fetch/XHR**.
2. Seite neu laden bzw. zur Produktseite navigieren.
3. Nach Requests suchen, die Begriffe wie `stock`, `availability`,
   `inventory` oder die Produkt-/Artikelnummer enthalten.
4. Request-URL kopieren, Response im Preview-Tab ansehen und den Pfad zum
   Verfügbarkeits-Feld notieren (z. B. `data.variants[0].available`).

Der mitgelieferte Helfer `npm run discover -- <produkt-url>` holt die Seite
serverseitig und sucht automatisch nach eingebetteten JSON-Blöcken
(Next.js `__NEXT_DATA__`, JSON-LD, `window.__INITIAL_STATE__`) sowie nach
Stock-bezogenen Textstellen – oft reicht das schon, ohne den Browser zu öffnen.

Gibt es keine brauchbare API, ist `mode: "html"` der Fallback (siehe
`config.example.json`).

### 2. Benachrichtigungskanal einrichten

**Telegram (empfohlen – am schnellsten, kostenlos, Push aufs Handy):**
1. Mit [@BotFather](https://t.me/BotFather) einen Bot anlegen -> Token kopieren.
2. Dem eigenen Bot eine Nachricht schreiben.
3. `https://api.telegram.org/bot<TOKEN>/getUpdates` aufrufen -> `chat.id` ablesen.
4. Beides in `.env` eintragen (`TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`).

**ntfy** (keine Registrierung nötig, App installieren, eigenes Topic abonnieren):
in `config.json` `notifiers.ntfy.enabled: true` setzen und ein einzigartiges
`topic` wählen.

**Discord**: Webhook-URL eines Kanals in `.env` (`DISCORD_WEBHOOK_URL`) eintragen
und `notifiers.discord.enabled: true` setzen.

Es können mehrere Notifier gleichzeitig aktiv sein (Redundanz empfohlen).

### 3. Starten

```bash
npm start
# oder mit alternativer Config:
node index.js /pfad/zu/meiner-config.json
```

Der Prozess läuft dauerhaft. Für echten 24/7-Betrieb auf einem VPS z. B. mit
`pm2 start index.js --name stock-watcher` oder als systemd-Service betreiben –
lokal auf dem eigenen Rechner reicht die Latenz meist nicht, wenn der Rechner
schläft oder das Netzwerk instabil ist.

## Config-Referenz (`config.json`)

```jsonc
{
  "notifiers": { /* siehe config.example.json */ },
  "targets": [
    {
      "name": "Sprechender Name",
      "mode": "json | html | regex",
      "url": "https://...",
      "intervalMs": 1500,       // Poll-Intervall in ms
      "cooldownMs": 120000,     // Mindestabstand zwischen Wiederholungs-Alerts
      "jsonPath": "data.available",       // nur mode=json
      "availableWhen": { "equals": true }, // json/regex: equals/notEquals/greaterThan/truthy
      "selector": "button.add-to-cart",    // nur mode=html
      "pattern": "\"available\":(true|false)" // nur mode=regex
    }
  ]
}
```

## Wichtige Hinweise

- **Rate-Limits respektieren**: Sehr aggressives Polling (mehrere Requests/Sekunde)
  kann dazu führen, dass der Shop deine IP blockt – dann bekommst du gar nichts
  mehr mit. 1-3 Sekunden Intervall ist meist ein guter Kompromiss zwischen
  Geschwindigkeit und Stabilität. Bei Bedarf pro Ziel unterschiedlich einstellen.
- **Nutzungsbedingungen des Shops prüfen**: Automatisiertes Abfragen kann gegen
  die AGB verstoßen. Dieses Tool ist für den persönlichen Gebrauch (Benachrichtigung,
  kein automatischer Kauf/Checkout) gedacht.
- **Kein automatischer Checkout enthalten**: Der Bot benachrichtigt dich nur –
  das bewusste Kaufen bleibt bei dir.
- Bei JS-lastigen Seiten ohne erkennbare API kann als letzte Instanz ein
  Headless-Browser (z. B. Playwright) genutzt werden; das ist aber deutlich
  langsamer pro Check und für "nur Sekunden verfügbar"-Produkte meist die
  schlechtere Wahl gegenüber einer direkten API-Anfrage.
