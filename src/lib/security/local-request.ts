/** Host names that mean "this machine". Anything else is refused. */
const LOOPBACK_HOSTNAMES = new Set(["127.0.0.1", "localhost", "[::1]"]);

/**
 * The host the browser actually addressed ("127.0.0.1:3000"). Next.js builds
 * `request.url` from the bind address, so only the Host header reveals a
 * DNS-rebinding attempt such as `evil.example:3000`.
 */
export function readRequestHost(request: Request): string {
  return request.headers.get("host") ?? new URL(request.url).host;
}

/** True when a `host[:port]` value points at the local machine. */
export function isLoopbackHost(host: string): boolean {
  try {
    return LOOPBACK_HOSTNAMES.has(new URL(`http://${host}`).hostname.toLowerCase());
  } catch {
    return false;
  }
}

/**
 * CSRF guard for state-changing routes: the request must address a loopback
 * host, and when the browser sends an Origin header it must be that same host.
 */
export function isTrustedLocalMutation(request: Request): boolean {
  const host = readRequestHost(request);
  if (!isLoopbackHost(host)) return false;
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
