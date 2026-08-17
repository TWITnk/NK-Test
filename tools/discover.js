/**
 * Kleiner Helfer, um für eine Produktseite mögliche Datenquellen zu finden,
 * die schneller/zuverlässiger sind als reines HTML-Scraping:
 * - eingebettete JSON-Blobs (Next.js __NEXT_DATA__, Shopify, JSON-LD)
 * - Hinweise auf Lagerbestand/Verfügbarkeit im Text
 *
 * Nutzung: node tools/discover.js <produkt-url>
 *
 * Für die *echte* interne API eines Shops: im Browser DevTools -> Network -> "Fetch/XHR"
 * öffnen, Seite laden/Reload, nach Requests suchen die Begriffe wie "stock",
 * "availability", "inventory" oder die Produkt-ID enthalten. Das ist meist die
 * schnellste und stabilste Quelle (siehe README).
 */
import * as cheerio from 'cheerio';

const url = process.argv[2];

if (!url) {
  console.error('Nutzung: node tools/discover.js <produkt-url>');
  process.exit(1);
}

const JSON_BLOB_PATTERNS = [
  { name: '__NEXT_DATA__ (Next.js)', regex: /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i },
  { name: 'window.__INITIAL_STATE__', regex: /window\.__INITIAL_STATE__\s*=\s*({[\s\S]*?});?\s*<\/script>/i },
  { name: 'JSON-LD', regex: /<script type="application\/ld\+json">([\s\S]*?)<\/script>/i },
];

const STOCK_KEYWORDS = ['availability', 'instock', 'in_stock', 'stock', 'lagerbestand', 'verfügbar', 'available'];

const res = await fetch(url, {
  headers: {
    'User-Agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
  },
});

if (!res.ok) {
  console.error(`HTTP ${res.status} ${res.statusText}`);
  process.exit(1);
}

const html = await res.text();
const $ = cheerio.load(html);

console.log(`\n=== ${url} ===`);
console.log(`Status: ${res.status}, Content-Length: ${html.length} Zeichen\n`);

let foundAny = false;

for (const { name, regex } of JSON_BLOB_PATTERNS) {
  const match = html.match(regex);
  if (!match) continue;
  foundAny = true;
  try {
    const data = JSON.parse(match[1]);
    const serialized = JSON.stringify(data);
    const hasStockHint = STOCK_KEYWORDS.some((kw) => serialized.toLowerCase().includes(kw));
    console.log(`✔ Gefunden: ${name}${hasStockHint ? '  [enthält evtl. Stock-Infos]' : ''}`);
    console.log(`  Größe: ${serialized.length} Zeichen - in einer Datei speichern und nach Stock-Feldern suchen.`);
  } catch {
    console.log(`✔ Gefunden: ${name} (nicht parsebar als JSON)`);
  }
}

if (!foundAny) {
  console.log('Keine eingebetteten JSON-Blobs gefunden - Seite ist wahrscheinlich clientseitig gerendert.');
  console.log('=> Öffne die Seite im Browser, DevTools -> Network -> Fetch/XHR, und suche nach der Stock-API.');
}

const bodyText = $('body').text().toLowerCase();
const textHints = STOCK_KEYWORDS.filter((kw) => bodyText.includes(kw));
if (textHints.length) {
  console.log(`\nTextliche Hinweise im HTML gefunden: ${textHints.join(', ')}`);
  console.log('Diese Begriffe eignen sich evtl. als "containsText"/"notContainsText" Heuristik im html-Modus.');
}
