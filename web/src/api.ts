export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  const data = (await res.json().catch(() => ({}))) as T & {
    error?: string;
  };
  if (!res.ok) throw new Error(data.error ?? "Algo falhou aqui dentro.");
  return data;
}
export const post = <T>(path: string, payload: unknown) =>
  api<T>(path, { method: "POST", body: JSON.stringify(payload) });
export const put = <T>(path: string, payload: unknown) =>
  api<T>(path, { method: "PUT", body: JSON.stringify(payload) });
export const del = <T>(path: string) => api<T>(path, { method: "DELETE" });
