'use strict';
// Small fetch wrapper for service-to-service calls (Node 18+ global fetch).
async function callService(baseUrl, path, { method = 'GET', body, headers = {}, timeoutMs = 4000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(baseUrl + path, {
      method,
      headers: { 'Content-Type': 'application/json', 'x-internal-key': process.env.INTERNAL_API_KEY || '', ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (_) { data = text; }
    if (!res.ok) {
      const err = new Error((data && data.error) || `Upstream responded ${res.status}`);
      err.status = res.status;
      err.upstream = true;
      throw err;
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { callService };
