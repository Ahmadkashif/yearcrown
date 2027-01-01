/** Sends JSON (or a form) to our own server. Throws an Error whose message can be shown as it is. */
export async function send<T = Record<string, unknown>>(path: string, body: unknown = {}, method = "POST"): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, body instanceof FormData ? { method, body } : { method, headers: { "content-type": "application/json", "x-time-zone": Intl.DateTimeFormat().resolvedOptions().timeZone ?? "" }, body: JSON.stringify(body) });
  } catch {
    throw new Error("We could not reach the server. Check your connection and try again.");
  }
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(out?.error ?? out?.message ?? "That did not work. Please try again.");
  return out as T;
}
