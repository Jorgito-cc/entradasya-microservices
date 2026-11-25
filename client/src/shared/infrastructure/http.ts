export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}
const tokenKey = "entradasya.session";
export const tokenStore = {
  get: () => localStorage.getItem(tokenKey),
  set: (token: string) => localStorage.setItem(tokenKey, token),
  clear: () => localStorage.removeItem(tokenKey),
};
export async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = tokenStore.get();
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData))
    headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", "Bearer " + token);
  let response: Response;
  try {
    response = await fetch((import.meta.env.VITE_API_BASE_URL || "") + path, {
      ...options,
      headers,
      signal: options.signal || AbortSignal.timeout(45000),
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    throw new ApiError(
      "No pudimos conectar. Comprobá que los servicios estén encendidos e intentá de nuevo.",
      0,
    );
  }
  if (!response.ok) {
    let body: { message?: string; detail?: string; code?: string } = {};
    try {
      body = await response.json();
    } catch {}
    if (response.status === 401 && token) {
      tokenStore.clear();
      window.dispatchEvent(new Event("session-expired"));
    }
    throw new ApiError(
      body.message ||
        (typeof body.detail === "string" ? body.detail : undefined) ||
        "No pudimos completar la solicitud.",
      response.status,
      body.code,
    );
  }
  if (response.status === 204) return undefined as T;
  if (response.headers.get("content-type")?.includes("application/pdf"))
    return (await response.blob()) as T;
  return response.json() as Promise<T>;
}
export const jsonBody = (body: unknown) => JSON.stringify(body);
