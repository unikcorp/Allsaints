import { NextRequest, NextResponse } from "next/server";

const LIVE_ORIGIN = "https://allsaintspublicschool.com";
const CONTACT_URL = `${LIVE_ORIGIN}/page/contact-us`;
const SESSION_COOKIE_NAME = "asps_contact_session";
const MAX_REDIRECT_HOPS = 4;

function isAllowedContactUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl, LIVE_ORIGIN);
    return parsed.origin === LIVE_ORIGIN && /^\/page\/contact-us\/?$/i.test(parsed.pathname);
  } catch {
    return false;
  }
}

function parseSetCookieSession(headers: Headers): string | null {
  const getSetCookie = (headers as unknown as { getSetCookie?: () => string[] }).getSetCookie;
  const cookies: string[] =
    typeof getSetCookie === "function"
      ? getSetCookie.call(headers)
      : headers.get("set-cookie")
        ? [headers.get("set-cookie") as string]
        : [];

  for (const cookieStr of cookies) {
    const match = cookieStr.match(/(?:^|,\s*)ci_session=([^;]+)/i);
    if (match && match[1]) {
      return match[1];
    }
  }
  return null;
}

function sanitizeHtml(html: string): string {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<link\b[^>]*>/gi, "")
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, "")
    .replace(/<(object|embed)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/\b(href|action)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '$1=$2#$2');
}

function rewriteRelativeUrls(html: string): string {
  return html.replace(
    /\b(src|href|action)=["'](?!https?:\/\/|#|mailto:|tel:|data:|javascript:)([^"']+)["']/gi,
    (_, attr, path) => `${attr}="${LIVE_ORIGIN}/${path.replace(/^\/+/, "")}"`
  );
}

function stripTags(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function attachSessionCookie(res: NextResponse, sessionId: string | null) {
  if (!sessionId) return;
  res.cookies.set(SESSION_COOKIE_NAME, sessionId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/api/live-contact-proxy",
    maxAge: 7200,
  });
}

async function fetchFollowSameOrigin(
  initialUrl: string,
  init: RequestInit,
  sessionRef: { id: string | null }
): Promise<{ status: number; html: string; finalUrl: string }> {
  let currentUrl = initialUrl;
  let currentInit: RequestInit = init;

  for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop++) {
    const res = await fetch(currentUrl, {
      ...currentInit,
      headers: {
        ...(currentInit.headers || {}),
        ...(sessionRef.id ? { Cookie: `ci_session=${sessionRef.id}` } : {}),
      },
      redirect: "manual",
      cache: "no-store",
    });

    const nextSession = parseSetCookieSession(res.headers);
    if (nextSession) sessionRef.id = nextSession;

    const location = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && location) {
      const resolved = new URL(location, currentUrl).toString();
      if (new URL(resolved).origin !== LIVE_ORIGIN) {
        return { status: res.status, html: "", finalUrl: resolved };
      }
      currentUrl = resolved;
      currentInit = { method: "GET" };
      continue;
    }

    const html = await res.text();
    return { status: res.status, html, finalUrl: currentUrl };
  }

  return { status: 500, html: "", finalUrl: currentUrl };
}

export async function POST(req: NextRequest) {
  try {
    const targetParam = req.nextUrl.searchParams.get("target") || CONTACT_URL;
    if (!isAllowedContactUrl(targetParam)) {
      return NextResponse.json({ ok: false, error: "Invalid target URL." }, { status: 400 });
    }

    const sessionRef: { id: string | null } = {
      id: req.cookies.get(SESSION_COOKIE_NAME)?.value || null,
    };

    if (!sessionRef.id) {
      try {
        const initRes = await fetch(CONTACT_URL, { method: "GET", cache: "no-store" });
        const initSession = parseSetCookieSession(initRes.headers);
        if (initSession) sessionRef.id = initSession;
      } catch {
        // Continue; POST may set a session cookie
      }
    }

    const incomingContentType = req.headers.get("content-type") || "";
    let outboundInit: RequestInit;
    if (incomingContentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      outboundInit = { method: "POST", body: formData };
    } else {
      const text = await req.text();
      outboundInit = {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: text,
      };
    }

    const result = await fetchFollowSameOrigin(CONTACT_URL, outboundInit, sessionRef);

    // Check for success alert message
    const successMatch = result.html.match(
      /<div[^>]*class=["'][^"']*alert-success[^"']*["'][^>]*>([\s\S]*?)<\/div>/i
    );
    if (successMatch) {
      const message = stripTags(successMatch[1]) || "Your inquiry has been submitted successfully.";
      const res = NextResponse.json({
        ok: true,
        status: "success",
        message,
      });
      attachSessionCookie(res, sessionRef.id);
      return res;
    }

    // Check for error alert or validation errors inside #open form
    const errorMatch = result.html.match(
      /<div[^>]*class=["'][^"']*alert-danger[^"']*["'][^>]*>([\s\S]*?)<\/div>/i
    );
    const formMatch = result.html.match(/<form\b[^>]*id=["']open["'][^>]*>[\s\S]*?<\/form>/i);
    const formHtml = formMatch ? sanitizeHtml(rewriteRelativeUrls(formMatch[0])) : null;
    const errorText = errorMatch ? stripTags(errorMatch[1]) : "";
    const hasFieldError =
      !!formHtml &&
      /<span[^>]*class=["'][^"']*(?:text-danger|error)[^"']*["'][^>]*>[^<\s][\s\S]*?<\/span>/i.test(
        formHtml
      );

    if (errorText || hasFieldError) {
      const res = NextResponse.json({
        ok: false,
        status: "error",
        message: errorText || "Please check the fields below and try again.",
        html: formHtml,
      });
      attachSessionCookie(res, sessionRef.id);
      return res;
    }

    // If the live server returned 200 without errors and no alert (some CampusOS themes redirect/reset the form)
    const res = NextResponse.json({
      ok: result.status < 400,
      status: result.status < 400 ? "success" : "error",
      message:
        result.status < 400
          ? "Your message has been submitted successfully."
          : "Unable to submit your query right now. Please try again.",
      html: formHtml,
    });
    attachSessionCookie(res, sessionRef.id);
    return res;
  } catch (err) {
    console.error("live-contact-proxy POST error:", err);
    return NextResponse.json(
      { ok: false, status: "error", error: "Unable to reach the official contact portal." },
      { status: 502 }
    );
  }
}
