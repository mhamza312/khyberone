const TOKEN_KEY = 'portal_token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) => {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
};

export async function api(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (auth && token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  } catch (_) {
    throw new Error('Network error. Please check your connection and try again.');
  }

  let data = null;
  try { data = await res.json(); } catch (_) { /* empty body */ }

  if (!res.ok) {
    if (res.status === 401 && auth && token) window.dispatchEvent(new Event('auth:expired'));
    const err = new Error((data && data.error) || `Request failed (${res.status})`);
    err.status = res.status;
    err.code = data && data.code;
    throw err;
  }
  return data;
}

export const MAX_FILE_BYTES = 2 * 1024 * 1024;
export const MAX_FILES = 5;
export const fmtSize = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

function toBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export async function uploadFile(file) {
  const data = toBase64(await file.arrayBuffer());
  const d = await api('/api/documents', { method: 'POST', body: { filename: file.name, contentType: file.type, data } });
  return d.document;
}

// Documents are private, so they are fetched with the auth header and saved from a blob URL.
export async function downloadDocument(doc) {
  const res = await fetch(`/api/documents/${doc.id}/download`, { headers: { Authorization: `Bearer ${getToken()}` } });
  if (!res.ok) throw new Error('Could not download the document');
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url; a.download = doc.filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const fmtDate = (iso) => {
  if (!iso) return '';
  const d = new Date(String(iso).includes('T') || String(iso).includes('Z') ? iso : `${String(iso).replace(' ', 'T')}Z`);
  return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
};
export const fmtDay = (iso) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { dateStyle: 'medium' }) : '');
