import { createServer } from 'node:http';
import { text } from 'node:stream/consumers';

const prismBase = 'http://127.0.0.1:4011';
const monitors = new Map();
let initialList;

async function seedMonitors(authorization) {
  initialList ??= fetch(`${prismBase}/urls`, { headers: { authorization } })
    .then(async (response) => {
      if (!response.ok) throw new Error(`Prism refused the initial list (${response.status})`);
      for (const monitor of await response.json()) monitors.set(monitor.id, monitor);
    })
    .catch((error) => {
      initialList = undefined;
      throw error;
    });
  await initialList;
}

function send(response, status, data, challenge) {
  response.statusCode = status;
  if (challenge) response.setHeader('WWW-Authenticate', challenge);
  if (data === undefined) return response.end();
  response.setHeader('Content-Type', 'application/json');
  response.end(JSON.stringify(data));
}

createServer(async (request, response) => {
  response.setHeader('Access-Control-Allow-Origin', '*');
  response.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  response.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
  if (request.method === 'OPTIONS') return send(response, 204);

  try {
    const body = await text(request);
    const { pathname, search, searchParams } = new URL(request.url, prismBase);
    const headers = { Accept: 'application/json' };
    const { authorization, 'content-type': contentType } = request.headers;
    if (authorization) headers.Authorization = authorization;
    if (contentType) headers['Content-Type'] = contentType;

    // Let Prism validate the request and provide the contract's sample data.
    const sample = await fetch(`${prismBase}${pathname}${search}`, {
      method: request.method,
      headers,
      body: body || undefined,
    });
    const data = await sample.json();
    if (!sample.ok || !pathname.startsWith('/urls')) {
      return send(response, sample.status, data, sample.headers.get('www-authenticate'));
    }

    await seedMonitors(authorization);
    if (pathname === '/urls') {
      if (request.method === 'GET') return send(response, 200, [...monitors.values()]);
      if (monitors.size >= 20) {
        return send(response, 409, { code: 'url_limit_reached', message: 'Maximum 20 URLs per user' });
      }

      const id = Math.max(0, ...monitors.keys()) + 1;
      const monitor = { ...data, ...JSON.parse(body), id, created_at: new Date().toISOString() };
      monitors.set(id, monitor);
      return send(response, 201, monitor);
    }

    const [, , idPart, report] = pathname.split('/');
    const id = Number(idPart);
    const monitor = monitors.get(id);
    if (!monitor) return send(response, 404, { code: 'not_found', message: 'URL not found' });

    if (request.method === 'PATCH') {
      const updated = { ...monitor, ...JSON.parse(body) };
      monitors.set(id, updated);
      return send(response, 200, updated);
    }

    if (report === 'alerts') {
      return send(response, 200, data.filter((alert) => alert.url_id === id));
    }

    const date = searchParams.get('date');
    const stats = data.url_id === id && data.date === date ? data : {
      url_id: id, date, total_checks: 0, successful_checks: 0, failed_checks: 0,
    };
    return send(response, 200, stats);
  } catch (error) {
    console.error(error.message);
    return send(response, 502, { code: 'mock_error', message: 'Could not read the Prism response' });
  }
}).listen(4010, 'localhost', () => {
  console.log('HTTP Monitor mock listening at http://localhost:4010');
});
