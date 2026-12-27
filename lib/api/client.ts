import { cookies } from "next/headers";

/**
 * Typed client for the Cosmara Django backend.
 *
 * Public reads run without cookies and can be cached by Next.js. Staff and
 * signed-in calls on the server forward the browser's auth cookies so the
 * backend sees the same session the user has.
 */

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields?: Record<string, string[]>,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function baseUrl(): string {
  const url = process.env.NEXT_PUBLIC_API_URL;
  if (!url) throw new Error("NEXT_PUBLIC_API_URL is not set");
  return url.replace(/\/$/, "");
}

type Options = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  /** Forward the browser's cookies (needed for signed-in and staff calls). */
  auth?: boolean;
  /** Next.js ISR revalidation in seconds, for public reads. */
  revalidate?: number;
};

export async function apiFetch<T>(path: string, opts: Options = {}): Promise<T> {
  const method = opts.method ?? "GET";
  const headers: Record<string, string> = { Accept: "application/json" };
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";

  if (opts.auth) {
    const store = await cookies();
    headers.Cookie = store.getAll().map((c) => `${c.name}=${c.value}`).join("; ");
    const csrf = store.get("cosmara_csrf")?.value;
    if (csrf && method !== "GET") headers["X-CSRF-Token"] = csrf;
  }

  const res = await fetch(`${baseUrl()}/api/v1${path}`, {
    method,
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    cache: opts.auth ? "no-store" : undefined,
    next: opts.revalidate !== undefined ? { revalidate: opts.revalidate } : undefined,
  });

  if (res.status === 204) return undefined as T;

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = data?.error ?? {};
    throw new ApiError(res.status, err.code ?? "error", err.message ?? res.statusText, err.fields);
  }
  return data as T;
}
