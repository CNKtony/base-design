// src/app/api/proxy/[...path]/route.ts
import { NextRequest, NextResponse } from "next/server";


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

  if (req.nextUrl.search) {
    url.search = req.nextUrl.search;
  }

  // =====================
  // BODY (STRICT)
  // =====================
  let body: BodyInit | undefined = undefined;

  if (["POST", "PUT", "PATCH"].includes(method)) {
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

  // =====================
  // HEADERS (SAFE)
  // =====================
  const headers: HeadersInit = {
    ...(API_KEY && { "X-API-KEY": API_KEY }),

    ...(req.headers.get("authorization") && {
      Authorization: req.headers.get("authorization")!,
    }),

    ...(req.headers.get("cookie") && {
      Cookie: req.headers.get("cookie")!,
    }),

    ...(req.headers.get("accept") && {
      Accept: req.headers.get("accept")!,
    }),

    ...(req.headers.get("origin") && {
      "x-frontend-origin": req.headers.get("origin")!,
    }),

    ...(req.headers.get("host") && {
      "x-frontend-host": req.headers.get("host")!,
    }),
  };

  // ⚠️ NE PAS forcer Content-Type pour multipart
  const contentType = req.headers.get("content-type");
  if (
    contentType &&
    !contentType.includes("multipart/form-data")
  ) {
    headers["Content-Type"] = contentType;
  }

  try {
    const res = await fetch(url.toString(), {
      method,
      headers,
      body,
      redirect: "manual",
    });

    // =====================
    // RESPONSE HEADERS
    // =====================
    const responseHeaders = new Headers();

// Copier tous les headers SAUF set-cookie
for (const [key, value] of res.headers.entries()) {
  if (key.toLowerCase() !== "set-cookie") {
    responseHeaders.set(key, value);
  }
}

// Réinjecter TOUS les cookies correctement
const setCookies = res.headers.getSetCookie?.() 
  || res.headers.get("set-cookie")?.split(/,(?=[^;]+=[^;]+)/);

if (setCookies) {
  for (const cookie of setCookies) {
    responseHeaders.append("set-cookie", cookie);
  }
}


    const origin = req.headers.get("origin") || "*";
    responseHeaders.set("Access-Control-Allow-Origin", origin);
    responseHeaders.set("Access-Control-Allow-Credentials", "true");
    responseHeaders.set(
      "Access-Control-Allow-Headers",
      "Content-Type, Authorization, Cookie"
    );
    responseHeaders.set(
      "Access-Control-Allow-Methods",
      "GET, POST, PUT, DELETE, OPTIONS"
    );
    if (res.status === 204) {
      return new NextResponse(null, {
        status: 204,
        headers: responseHeaders,
      });
    }
    // =====================
    // BINARY / STREAM
    // =====================
    const resContentType = res.headers.get("content-type") || "";

    if (
      resContentType.startsWith("image/") ||
      resContentType === "application/octet-stream"
    ) {
      return new NextResponse(await res.arrayBuffer(), {
        status: res.status,
        headers: responseHeaders,
      });
    }

    // =====================
    // TEXT / JSON
    // =====================
    return new NextResponse(await res.text(), {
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


// =====================
// EXPORTS (NEXT.JS SAFE)
// =====================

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

export function PATCH(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return handleProxyRequest(req, context, "PATCH");
}

export function DELETE(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return handleProxyRequest(req, context, "DELETE");
}

export function OPTIONS(req: NextRequest) {
  const origin = req.headers.get("origin");

  if (!origin) {
    return new NextResponse(null, { status: 204 });
  }

  return new NextResponse(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": origin, // JAMAIS "*"
      "Access-Control-Allow-Credentials": "true",
      "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
      "Access-Control-Allow-Headers":
        "Content-Type, Authorization, X-API-KEY",
      "Vary": "Origin", // 🔥 CRITIQUE en prod
    },
  });
}
