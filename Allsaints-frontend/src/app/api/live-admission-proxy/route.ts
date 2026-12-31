import { NextRequest, NextResponse } from "next/server";

const LIVE_ORIGIN = "https://allsaintspublicschool.com";
const DEFAULT_FORM_URL = `${LIVE_ORIGIN}/online_admission`;
const SESSION_COOKIE_NAME = "asps_live_session";
const MAX_REDIRECT_HOPS = 4;

function isAllowedLiveUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl, LIVE_ORIGIN);
    return parsed.origin === LIVE_ORIGIN && (parsed.protocol === "https:" || parsed.protocol === "http:");
  } catch {
    return false;
  }
}

function resolveLiveUrl(rawUrl: string, baseUrl: string = LIVE_ORIGIN): string {
  return new URL(rawUrl, baseUrl).toString();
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

function rewriteRelativeUrls(html: string): string {
  return html.replace(
    /\b(src|href|action)=["'](?!https?:\/\/|#|mailto:|tel:|data:|javascript:)([^"']+)["']/gi,
    (_, attr, path) => `${attr}="${LIVE_ORIGIN}/${path.replace(/^\/+/, "")}"`
  );
}

function sanitizeHtml(html: string): string {
  return html
    // Remove script/style/link/iframe/object/embed tags
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<link\b[^>]*>/gi, "")
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, "")
    .replace(/<(object|embed)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    // Remove school logo / print header banner images (keep student/parent photos)
    .replace(/<img\b[^>]*\bsrc\s*=\s*["'][^"']*(?:print_headerfooter|school_content|online_admission_receipt)[^"']*["'][^>]*>/gi, "")
    // Remove inline event handler attributes (onclick, onload, etc.)
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    // Neutralize javascript: URLs
    .replace(/\b(href|action)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '$1=$2#$2');
}

function removeKnownModals(html: string): string {
  const modalIds = [
    "checkOnlineAdmissionStatus",
    "userlogin",
    "usersignup",
    "forgotmodal",
    "gauthenticateModal",
  ];
  let out = html;
  for (const id of modalIds) {
    const idx = out.search(new RegExp(`<div[^>]*\\bid=["']${id}["']`, "i"));
    if (idx !== -1) {
      out = out.slice(0, idx);
    }
  }
  return out;
}

function extractMainContent(fullHtml: string): string {
  // Try exact SmartSchool outer wrapper first
  const wrapperStart = fullHtml.search(
    /<div\s+class=["'][^"']*container\s+spacet60\s+spaceb60[^"']*["']/i
  );

  if (wrapperStart !== -1) {
    let slice = fullHtml.slice(wrapperStart);
    const footerIdx = slice.search(/<footer\b/i);
    if (footerIdx !== -1) {
      slice = slice.slice(0, footerIdx);
    }
    // Trim closing outer wrapper/row/container tags gently is okay; browsers normalize unbalanced end tags,
    // and we remove known modal markup after the main content.
    slice = removeKnownModals(slice);
    return sanitizeHtml(rewriteRelativeUrls(slice));
  }

  // Fallback: extract <body ...>...</body> without header/footer
  const bodyMatch = fullHtml.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  if (bodyMatch) {
    let body = bodyMatch[1];
    body = body.replace(/<header\b[^>]*>[\s\S]*?<\/header>/gi, "");
    const footerIdx = body.search(/<footer\b/i);
    if (footerIdx !== -1) {
      body = body.slice(0, footerIdx);
    }
    body = removeKnownModals(body);
    return sanitizeHtml(rewriteRelativeUrls(body));
  }

  return sanitizeHtml(rewriteRelativeUrls(fullHtml));
}

function extractForm1(fullHtml: string): string | null {
  const match = fullHtml.match(/<form\b[^>]*id=["']form1["'][^>]*>[\s\S]*?<\/form>/i);
  if (!match) return null;
  return sanitizeHtml(rewriteRelativeUrls(match[0]));
}

function extractRefNo(url: string, html: string): string | null {
  const urlMatch = url.match(/online_admission_review\/([A-Za-z0-9_-]+)/i);
  if (urlMatch?.[1]) return urlMatch[1];

  const textMatch = html.match(/Reference\s*(?:Number|No\.?)\s*[:#]?\s*<[^>]*>?\s*([A-Za-z0-9_-]{4,})/i);
  if (textMatch?.[1]) return textMatch[1];

  return null;
}

function buildCookieHeader(sessionId: string | null): HeadersInit {
  return sessionId ? { Cookie: `ci_session=${sessionId}` } : {};
}

function attachSessionCookie(res: NextResponse, sessionId: string | null) {
  if (!sessionId) return;
  res.cookies.set(SESSION_COOKIE_NAME, sessionId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/api/live-admission-proxy",
    maxAge: 7200,
  });
}

async function fetchFollowSameOrigin(
  initialUrl: string,
  init: RequestInit,
  sessionRef: { id: string | null }
): Promise<{
  finalUrl: string;
  externalRedirect: string | null;
  status: number;
  html: string;
  didRedirect: boolean;
}> {
  let currentUrl = initialUrl;
  let currentInit: RequestInit = init;
  let didRedirect = false;

  for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop++) {
    const res = await fetch(currentUrl, {
      ...currentInit,
      headers: {
        ...(currentInit.headers || {}),
        ...buildCookieHeader(sessionRef.id),
      },
      redirect: "manual",
      cache: "no-store",
    });

    const nextSession = parseSetCookieSession(res.headers);
    if (nextSession) {
      sessionRef.id = nextSession;
    }

    const location = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && location) {
      const resolved = resolveLiveUrl(location, currentUrl);
      didRedirect = true;
      if (!isAllowedLiveUrl(resolved)) {
        return {
          finalUrl: resolved,
          externalRedirect: resolved,
          status: res.status,
          html: "",
          didRedirect: true,
        };
      }
      currentUrl = resolved;
      currentInit = { method: "GET" };
      continue;
    }

    const contentType = res.headers.get("content-type") || "";
    const text = contentType.includes("json")
      ? await res.text()
      : await res.text();

    return {
      finalUrl: currentUrl,
      externalRedirect: null,
      status: res.status,
      html: text,
      didRedirect,
    };
  }

  return {
    finalUrl: currentUrl,
    externalRedirect: null,
    status: 500,
    html: "",
    didRedirect,
  };
}

export async function POST(req: NextRequest) {
  try {
    const sessionRef: { id: string | null } = {
      id: req.cookies.get(SESSION_COOKIE_NAME)?.value || null,
    };

    const incomingContentType = req.headers.get("content-type") || "";
    const targetParam = req.nextUrl.searchParams.get("target") || DEFAULT_FORM_URL;

    if (!isAllowedLiveUrl(targetParam)) {
      return NextResponse.json(
        { ok: false, error: "Invalid target URL." },
        { status: 400 }
      );
    }

    const targetUrl = resolveLiveUrl(targetParam);

    // Ensure we have a live ci_session cookie before submitting Step 1 or checking status
    if (
      !sessionRef.id &&
      (targetUrl === DEFAULT_FORM_URL || /\/welcome\/checkadmissionstatus\/?$/i.test(targetUrl))
    ) {
      try {
        const initRes = await fetch(DEFAULT_FORM_URL, {
          method: "GET",
          cache: "no-store",
        });
        const initSession = parseSetCookieSession(initRes.headers);
        if (initSession) sessionRef.id = initSession;
      } catch {
        // Proceed anyway; POST may issue a session cookie
      }
    }

    let outboundInit: RequestInit;
    if (incomingContentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      outboundInit = {
        method: "POST",
        body: formData,
      };
    } else if (incomingContentType.includes("application/x-www-form-urlencoded")) {
      const text = await req.text();
      outboundInit = {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: text,
      };
    } else if (incomingContentType.includes("application/json")) {
      const json = await req.json().catch(() => ({}));
      const urlToFetch =
        typeof json.url === "string" && isAllowedLiveUrl(json.url)
          ? resolveLiveUrl(json.url)
          : null;
      if (!urlToFetch) {
        return NextResponse.json(
          { ok: false, error: "Invalid URL." },
          { status: 400 }
        );
      }
      const method = json.method === "GET" ? "GET" : "POST";
      outboundInit = {
        method,
      };
      const result = await fetchFollowSameOrigin(urlToFetch, outboundInit, sessionRef);
      const res = buildResponse(result, urlToFetch);
      attachSessionCookie(res, sessionRef.id);
      return res;
    } else {
      const raw = await req.text();
      outboundInit = {
        method: "POST",
        body: raw || undefined,
      };
    }

    // Special handling for Check Admission Status JSON endpoint
    if (/\/welcome\/checkadmissionstatus\/?$/i.test(targetUrl)) {
      const statusResult = await fetchFollowSameOrigin(targetUrl, outboundInit, sessionRef);
      try {
        const parsed = JSON.parse(statusResult.html.trim()) as {
          status?: number | string;
          refno?: string | number;
          error?: string | Record<string, string>;
        };
        const statusCode = Number(parsed.status);
        if (statusCode === 0 || statusCode === 2) {
          const res = NextResponse.json({
            ok: false,
            status: statusCode,
            error: parsed.error || "Invalid Reference Number or Date of Birth.",
          });
          attachSessionCookie(res, sessionRef.id);
          return res;
        }
        if (parsed.refno) {
          const reviewUrl = `${LIVE_ORIGIN}/welcome/online_admission_review/${encodeURIComponent(
            String(parsed.refno)
          )}`;
          const reviewResult = await fetchFollowSameOrigin(
            reviewUrl,
            { method: "GET" },
            sessionRef
          );
          const res = NextResponse.json({
            ok: reviewResult.status < 400,
            step: "review",
            finalUrl: reviewResult.finalUrl,
            refNo: String(parsed.refno),
            html: extractMainContent(reviewResult.html),
          });
          attachSessionCookie(res, sessionRef.id);
          return res;
        }
      } catch {
        // Fall through to standard response handler
      }
      const res = buildResponse(statusResult, targetUrl);
      attachSessionCookie(res, sessionRef.id);
      return res;
    }

    const result = await fetchFollowSameOrigin(targetUrl, outboundInit, sessionRef);
    const res = buildResponse(result, targetUrl);
    attachSessionCookie(res, sessionRef.id);
    return res;
  } catch (err) {
    console.error("live-admission-proxy POST error:", err);
    return NextResponse.json(
      {
        ok: false,
        error: "Unable to communicate with the official admission portal. Please try again.",
      },
      { status: 502 }
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    const sessionRef: { id: string | null } = {
      id: req.cookies.get(SESSION_COOKIE_NAME)?.value || null,
    };

    const targetParam = req.nextUrl.searchParams.get("target");
    if (!targetParam || !isAllowedLiveUrl(targetParam)) {
      return NextResponse.json(
        { ok: false, error: "Invalid target URL." },
        { status: 400 }
      );
    }

    const targetUrl = resolveLiveUrl(targetParam);
    const result = await fetchFollowSameOrigin(targetUrl, { method: "GET" }, sessionRef);
    const res = buildResponse(result, targetUrl);
    attachSessionCookie(res, sessionRef.id);
    return res;
  } catch (err) {
    console.error("live-admission-proxy GET error:", err);
    return NextResponse.json(
      {
        ok: false,
        error: "Unable to load the requested admission step. Please try again.",
      },
      { status: 502 }
    );
  }
}

function buildResponse(
  result: {
    finalUrl: string;
    externalRedirect: string | null;
    status: number;
    html: string;
    didRedirect: boolean;
  },
  initialTargetUrl: string
) {
  if (result.externalRedirect) {
    return NextResponse.json({
      ok: true,
      step: "external",
      redirectUrl: result.externalRedirect,
      refNo: null,
      html: "",
    });
  }

  // Handle JSON final submission response (e.g. {"status":"1","error":"","id":"32","msg":"","reference_no":"670251"})
  const trimmedBody = result.html.trim();
  if (trimmedBody.startsWith("{") && trimmedBody.endsWith("}")) {
    try {
      const parsed = JSON.parse(trimmedBody) as Record<string, unknown>;
      const refFromJson = parsed.reference_no ? String(parsed.reference_no) : null;
      const isSuccess = String(parsed.status) === "1" || parsed.status === true;
      return NextResponse.json({
        ok: isSuccess,
        step: "result",
        finalUrl: result.finalUrl,
        refNo: refFromJson,
        html: "",
        error: isSuccess
          ? undefined
          : (typeof parsed.msg === "string" && parsed.msg) ||
            (typeof parsed.error === "string" && parsed.error) ||
            "Submission failed. Please try again.",
      });
    } catch {
      // Fall through to HTML parsing
    }
  }

  const refNo = extractRefNo(result.finalUrl, result.html);
  const isReviewPage = /online_admission_review/i.test(result.finalUrl);
  const isInitialFormPage =
    !result.didRedirect &&
    /\/online_admission\/?(\?.*)?$/i.test(result.finalUrl) &&
    /\/online_admission\/?(\?.*)?$/i.test(initialTargetUrl);

  // If Step 1 returned 200 without redirecting, check if it's the form with validation errors
  if (isInitialFormPage) {
    const formHtml = extractForm1(result.html);
    if (formHtml) {
      const hasErrors = /<span[^>]*class=["'][^"']*text-danger[^"']*["'][^>]*>[^<\s][\s\S]*?<\/span>/i.test(
        formHtml
      );
      return NextResponse.json({
        ok: !hasErrors,
        step: "form",
        finalUrl: result.finalUrl,
        refNo: null,
        html: formHtml,
        message: hasErrors
          ? "Please check the highlighted fields below and submit again."
          : null,
      });
    }
  }

  // If redirected back to edit form (e.g. clicking Edit on the review page)
  if (/editonlineadmission/i.test(result.finalUrl) || /\/online_admission\/?$/i.test(result.finalUrl)) {
    const formHtml = extractForm1(result.html);
    if (formHtml) {
      return NextResponse.json({
        ok: true,
        step: "form",
        finalUrl: result.finalUrl,
        refNo,
        html: formHtml,
        message: null,
      });
    }
  }

  const mainHtml = extractMainContent(result.html);

  return NextResponse.json({
    ok: result.status < 400,
    step: isReviewPage ? "review" : "result",
    finalUrl: result.finalUrl,
    refNo,
    html: mainHtml,
  });
}
