/**
 * Session gate for the app shell and onboarding (D-008).
 *
 * - No session cookie → redirect to /signin?next=<path>.
 * - Otherwise GET /me from the API (server-to-server, forwarding the cookies). On 401 it refreshes
 *   once with ht_refresh; on success it forwards the new Set-Cookie headers to the browser and
 *   retries /me. Still 401 → /signin?next=<path>.
 * - The /me payload is handed to server components in a request header (ME_HEADER), so each
 *   navigation costs one API call. Any client-sent value of that header is dropped first.
 */
import { NextResponse, type NextRequest } from "next/server";
import { CSRF_HEADER, CSRF_VALUE } from "@/lib/auth";
import { ME_HEADER } from "@/lib/me";

const API = (process.env.API_INTERNAL_URL ?? "http://localhost:8000").replace(/\/$/, "");
const SESSION_COOKIES = ["ht_access", "ht_refresh"] as const;

export const config = {
  matcher: [
    "/today/:path*",
    "/write/:path*",
    "/library/:path*",
    "/practice/:path*",
    "/progress/:path*",
    "/start/:path*",
  ],
};

function toSignin(req: NextRequest): NextResponse {
  const url = req.nextUrl.clone();
  url.pathname = "/signin";
  url.search = `?next=${encodeURIComponent(req.nextUrl.pathname + req.nextUrl.search)}`;
  return NextResponse.redirect(url);
}

/** Replace session cookies in a Cookie header with the values from Set-Cookie headers. */
export function mergeCookies(cookieHeader: string, setCookies: string[]): string {
  const jar = new Map<string, string>();
  for (const part of cookieHeader.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name) jar.set(name, rest.join("="));
  }
  for (const sc of setCookies) {
    const [pair] = sc.split(";");
    const [name, ...rest] = pair.trim().split("=");
    if (name) jar.set(name, rest.join("="));
  }
  return [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
}

async function fetchMe(cookie: string): Promise<Response> {
  return fetch(`${API}/api/v1/me`, { headers: { cookie }, cache: "no-store" });
}

export async function middleware(req: NextRequest): Promise<NextResponse> {
  if (!SESSION_COOKIES.some((c) => req.cookies.has(c))) return toSignin(req);

  let cookie = req.headers.get("cookie") ?? "";
  let setCookies: string[] = [];
  let me: Response;
  try {
    me = await fetchMe(cookie);
    if (me.status === 401 && req.cookies.has("ht_refresh")) {
      const refreshed = await fetch(`${API}/api/v1/auth/refresh`, {
        method: "POST",
        headers: { cookie, [CSRF_HEADER]: CSRF_VALUE },
        cache: "no-store",
      });
      if (refreshed.ok) {
        setCookies = refreshed.headers.getSetCookie();
        cookie = mergeCookies(cookie, setCookies);
        me = await fetchMe(cookie);
      }
    }
  } catch {
    return new NextResponse("The service is unavailable. Please try again shortly.", {
      status: 503,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }

  if (me.status === 401) return toSignin(req);
  if (!me.ok) {
    return new NextResponse("The service is unavailable. Please try again shortly.", {
      status: 503,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }

  const headers = new Headers(req.headers);
  headers.set("cookie", cookie);
  headers.set(ME_HEADER, encodeURIComponent(JSON.stringify(await me.json())));
  const res = NextResponse.next({ request: { headers } });
  for (const sc of setCookies) res.headers.append("set-cookie", sc);
  return res;
}
