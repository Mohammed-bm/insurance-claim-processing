const TOKEN_KEY = "token";
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t: string | null) =>
  t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY);

let onUnauthorized: () => void = () => {};
export const setUnauthorizedHandler = (fn: () => void) => (onUnauthorized = fn);

export class ApiError extends Error {
  public status: number;
  public details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const res = await fetch(`${API_BASE_URL}${path}`, { ...init, headers });

  if (res.status === 401 && token) onUnauthorized();   // expired or invalid token
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    let details: unknown;
    try {
      const body = await res.json();
      message = body?.error?.message ?? body?.detail ?? message; // your {"status":"error","error":{...}} shape
      details = body?.error?.details;
    } catch {}
    throw new ApiError(res.status, message, details);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const post = <T,>(path: string, body: BodyInit, json = false) =>
  api<T>(path, {
    method: "POST",
    body,
    headers: json ? { "Content-Type": "application/json" } : undefined,
  });

// Files need the Authorization header, so a plain <a href> won't work.
export async function fetchFileBlob(path: string): Promise<Blob> {
  const headers: HeadersInit = { Authorization: `Bearer ${getToken()}` };
  const res = await fetch(path, { headers });
  if (!res.ok) throw new ApiError(res.status, "Could not load file");
  return res.blob();
}