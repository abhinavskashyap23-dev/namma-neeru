export class RequestError extends Error {
  constructor(message, status, fields = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

async function request(method, path, body) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new RequestError('Cannot reach the server. Check your connection and try again.', 0);
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) window.dispatchEvent(new Event('session-ended'));
    throw new RequestError(data.error ?? 'Something went wrong. Please try again.', res.status, data.fields);
  }
  return data;
}

export const api = {
  get: (path, params) => {
    const query = new URLSearchParams(Object.entries(params ?? {}).filter(([, v]) => v));
    return request('GET', query.size ? `${path}?${query}` : path);
  },
  post: (path, body) => request('POST', path, body),
  put: (path, body) => request('PUT', path, body),
  patch: (path, body) => request('PATCH', path, body),
};
