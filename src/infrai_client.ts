export type Envelope<T> = { ok: boolean; data?: T; error?: { code: string; message?: string }; metadata?: unknown };

export class InfraiError extends Error {
  code: string;
  status: number;
  constructor(code: string, status: number, message: string) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export class InfraiClient {
  private key: string;
  // canonical base_url="https://api.infrai.cc/v1" for every capability in this workflow.
  private baseUrl = "https://api.infrai.cc/v1";

  constructor(key: string) {
    this.key = key;
  }

  async request<T>(path: string, method: string, body?: unknown): Promise<T> {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const response = await fetch(`${this.baseUrl}${path}`, {
        method,
        headers: { Authorization: `Bearer ${this.key}`, "Content-Type": "application/json" },
        ...(body === undefined ? {} : { body: JSON.stringify(body) })
      });
      const envelope = await response.json() as Envelope<T>;
      if (!envelope.ok) {
        const error = envelope.error ?? { code: "", message: "Request rejected" };
        if (response.status === 429 && attempt < 3) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "");
          const delay = Number.isFinite(retryAfter) ? retryAfter * 1000 : 250 * 2 ** attempt;
          await new Promise((resolve) => setTimeout(resolve, delay));
          continue;
        }
        throw new InfraiError(error.code, response.status, error.message ?? error.code);
      }
      if (response.status >= 500) throw new InfraiError(String(response.status), response.status, "Upstream request failed");
      return envelope.data as T;
    }
    throw new InfraiError("429", 429, "Retry budget exhausted");
  }

  createUser(body: { email: string; password?: string; name?: string; metadata?: unknown; vendor?: string; mode?: string; idempotency_key?: string }) {
    return this.request<{ user_id: string }>("/auth/user/create", "POST", body);
  }

  createKey(body: { project_id?: string; name?: string; scopes?: string[]; idempotency_key?: string }) {
    return this.request<{ key_id: string; key_secret: string }>("/account/keys/create", "POST", body);
  }
}
