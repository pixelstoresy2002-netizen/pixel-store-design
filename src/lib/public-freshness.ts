// Respect the public origin's freshness budget. A missing lifetime grants no reuse.
export function freshUntil(headers: Headers, requestedAt: number, now = Date.now()) {
  const policy = headers.get('cache-control') ?? '';
  const maxAge = /(?:^|,)\s*max-age=(\d+)\s*(?:,|$)/i.exec(policy);
  if (!maxAge || /(?:^|,)\s*(?:no-store|no-cache|private)\b/i.test(policy)) return 0;
  const age = Number(headers.get('age') ?? 0) * 1000;
  const date = Date.parse(headers.get('date') ?? '');
  const elapsed = Math.max(now - requestedAt, age + now - requestedAt, Number.isFinite(date) ? now - date : 0);
  return now + Math.min(15_000, Number(maxAge[1]) * 1000 - elapsed);
}

export function beforeOfferChange(until: number, offers: { startTime: string; endTime: string }[], now = Date.now()) {
  for (const offer of offers) {
    for (const value of [offer.startTime, offer.endTime]) {
      const boundary = Date.parse(value);
      if (boundary > now) until = Math.min(until, boundary);
    }
  }
  return until;
}
