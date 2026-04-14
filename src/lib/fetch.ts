/**
 * fetch 후 response.ok 검사 및 JSON 파싱을 한 번에 수행.
 * 4xx/5xx 시 에러 메시지를 담아 throw.
 */
export async function fetchJson<T = unknown>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const text = await response.text();
  if (!response.ok) {
    let message = `Request failed: ${response.status} ${response.statusText}`;
    try {
      const body = text ? JSON.parse(text) : null;
      if (body?.message) message = body.message;
      else if (body?.error) message = body.error;
    } catch {
      if (text) message = text.slice(0, 200);
    }
    throw new Error(message);
  }
  if (!text || text.trim() === "") return undefined as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error("Invalid JSON response");
  }
}
