// src/app/api/proxy/[...path]/route.ts - VERSION AMÉLIORÉE
import { NextRequest, NextResponse } from "next/server";

/**
 * Copier proprement tous les headers
 */
function copyHeaders(source: Headers): Headers {
  const target = new Headers();
  for (const [key, value] of source.entries()) {
    target.set(key, value);
  }
  return target;
}

/**
 * Proxy handler principal
 */
async function handleProxyRequest(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
  method: string
) {
  const { path } = await context.params;

  const API_URL = process.env.API_URL;
  const API_KEY = process.env.API_KEY;

  if (!API_URL) {
    return NextResponse.json(
      { error: "API_URL non configuré" },
      { status: 500 }
    );
  }

  const backendPath = "/" + path.join("/");
  const url = new URL(backendPath, API_URL);

  // ✅ transmettre query params
  if (req.nextUrl.search) {
    url.search = req.nextUrl.search;
  }

  const targetUrl = url.toString();

  try {
    // ---------- BODY ----------
    let body: BodyInit | undefined;
    if (method !== "GET" && method !== "HEAD") {
      const contentType = req.headers.get("content-type") || "";

      if (contentType.includes("application/json")) {
        body = await req.text();
      } else if (contentType.includes("multipart/form-data")) {
        body = await req.formData();
      } else if (contentType.includes("application/x-www-form-urlencoded")) {
        body = await req.text();
      } else {
        body = await req.arrayBuffer();
      }
    }

    // ---------- HEADERS ----------
    const headers: HeadersInit = {
      ...(API_KEY && { "X-API-KEY": API_KEY }),

      // Infos frontend (utile backend / logs)
      ...(req.headers.get("origin") && {
        "x-frontend-origin": req.headers.get("origin")!,
      }),
      ...(req.headers.get("host") && {
        "x-frontend-host": req.headers.get("host")!,
      }),

      // Headers standards
      ...(req.headers.get("accept") && {
        Accept: req.headers.get("accept")!,
      }),
      ...(req.headers.get("authorization") && {
        Authorization: req.headers.get("authorization")!,
      }),
      ...(req.headers.get("content-type") && {
        "Content-Type": req.headers.get("content-type")!,
      }),

      // 🔥 indispensable pour auth cookie
      ...(req.headers.get("cookie") && {
        Cookie: req.headers.get("cookie")!,
      }),
    };

    const res = await fetch(targetUrl, {
      method,
      headers,
      body,
      redirect: "manual",
    });

    // ---------- HEADERS RESPONSE ----------
    const responseHeaders = copyHeaders(res.headers);

    // CORS (utile même si même-origin en dev)
    const origin = req.headers.get("origin") || "*";
    responseHeaders.set("Access-Control-Allow-Origin", origin);
    responseHeaders.set("Access-Control-Allow-Credentials", "true");
    responseHeaders.set(
      "Access-Control-Allow-Headers",
      "Content-Type, Authorization, X-API-KEY, Cookie"
    );
    responseHeaders.set(
      "Access-Control-Allow-Methods",
      "GET, POST, PUT, DELETE, OPTIONS"
    );

    // ---------- STREAM / BINARY ----------
    const contentType = res.headers.get("content-type") || "";

    if (
      contentType.startsWith("image/") ||
      contentType === "application/octet-stream"
    ) {
      const buffer = await res.arrayBuffer();
      return new NextResponse(buffer, {
        status: res.status,
        headers: responseHeaders,
      });
    }

    // ---------- TEXTE / JSON ----------
    const text = await res.text();
    return new NextResponse(text, {
      status: res.status,
      headers: responseHeaders,
    });
  } catch (err) {
    console.error("[PROXY] error:", err);
    return NextResponse.json(
      {
        error: "Erreur proxy backend",
        details: err instanceof Error ? err.message : String(err),
      },
      { status: 500 }
    );
  }
}

// ---------- EXPORT METHODS ----------

export function GET(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return handleProxyRequest(req, context, "GET");
}

export function POST(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return handleProxyRequest(req, context, "POST");
}

export function PUT(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return handleProxyRequest(req, context, "PUT");
}

export function DELETE(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return handleProxyRequest(req, context, "DELETE");
}

export function OPTIONS(req: NextRequest) {
  return new NextResponse(null, {
    status: 200,
    headers: {
      "Access-Control-Allow-Origin": req.headers.get("origin") || "*",
      "Access-Control-Allow-Credentials": "true",
      "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
      "Access-Control-Allow-Headers":
        "Content-Type, Authorization, X-API-KEY, Cookie",
    },
  });
}
