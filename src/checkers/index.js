import * as cheerio from 'cheerio';

async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function resolveJsonPath(obj, jsonPath) {
  return jsonPath
    .split('.')
    .reduce((acc, key) => (acc === undefined || acc === null ? undefined : acc[key]), obj);
}

function matchesAvailableWhen(value, availableWhen = {}) {
  if ('equals' in availableWhen) return value === availableWhen.equals;
  if ('notEquals' in availableWhen) return value !== availableWhen.notEquals;
  if ('greaterThan' in availableWhen) return typeof value === 'number' && value > availableWhen.greaterThan;
  if ('truthy' in availableWhen) return Boolean(value) === availableWhen.truthy;
  return Boolean(value);
}

async function checkJson(target) {
  const res = await fetchWithTimeout(
    target.url,
    {
      method: target.method ?? 'GET',
      headers: {
        'User-Agent': target.userAgent,
        Accept: 'application/json',
        ...(target.headers ?? {}),
      },
    },
    target.requestTimeoutMs
  );

  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${res.statusText}`);
  }

  const data = await res.json();
  const value = target.jsonPath ? resolveJsonPath(data, target.jsonPath) : data;
  const available = matchesAvailableWhen(value, target.availableWhen);

  return { available, raw: value };
}

async function checkHtml(target) {
  const res = await fetchWithTimeout(
    target.url,
    {
      method: target.method ?? 'GET',
      headers: {
        'User-Agent': target.userAgent,
        Accept: 'text/html',
        ...(target.headers ?? {}),
      },
    },
    target.requestTimeoutMs
  );

  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${res.statusText}`);
  }

  const html = await res.text();
  const $ = cheerio.load(html);
  const cond = target.availableWhen ?? {};

  let available = true;
  const lowerHtml = html.toLowerCase();

  if (cond.selectorExists) {
    const el = $(target.selector);
    available = available && el.length > 0 && el.attr('disabled') === undefined;
  }

  if (cond.containsText) {
    const needles = Array.isArray(cond.containsText) ? cond.containsText : [cond.containsText];
    available = available && needles.some((t) => lowerHtml.includes(t.toLowerCase()));
  }

  if (cond.notContainsText) {
    const needles = Array.isArray(cond.notContainsText) ? cond.notContainsText : [cond.notContainsText];
    available = available && !needles.some((t) => lowerHtml.includes(t.toLowerCase()));
  }

  return { available, raw: null };
}

async function checkRegex(target) {
  const res = await fetchWithTimeout(
    target.url,
    { method: target.method ?? 'GET', headers: { 'User-Agent': target.userAgent, ...(target.headers ?? {}) } },
    target.requestTimeoutMs
  );

  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${res.statusText}`);
  }

  const text = await res.text();
  const re = new RegExp(target.pattern, target.flags ?? '');
  const match = text.match(re);
  const value = match ? (match[1] ?? match[0]) : undefined;
  const available = matchesAvailableWhen(value, target.availableWhen);

  return { available, raw: value };
}

const CHECKERS = {
  json: checkJson,
  html: checkHtml,
  regex: checkRegex,
};

export async function checkTarget(target) {
  const checker = CHECKERS[target.mode];
  if (!checker) {
    throw new Error(`Unbekannter Modus "${target.mode}" für Target "${target.name}". Erlaubt: json, html, regex.`);
  }
  return checker(target);
}
