import { NextResponse, type NextRequest } from "next/server";
import { isLoopbackHost, readRequestHost } from "@/lib/security/local-request";

/**
 * Refuses any request whose Host header is not loopback. This blocks DNS-rebinding
 * attacks where a malicious website resolves its own domain to 127.0.0.1 to read
 * this app's API from the user's browser.
 */
export function proxy(request: NextRequest) {
  if (!isLoopbackHost(readRequestHost(request))) {
    return new NextResponse("This app only accepts requests addressed to 127.0.0.1 or localhost.", { status: 421 });
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
