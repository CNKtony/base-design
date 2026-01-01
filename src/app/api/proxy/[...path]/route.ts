// src/app/api/proxy/[...path]/route.ts - VERSION AMÉLIORÉE
import { NextRequest, NextResponse } from "next/server";

// Fonction pour copier les headers proprement
function copyHeaders(source: Headers): Headers {
  const target = new Headers();
  for (const [key, value] of source.entries()) {
    target.set(key, value);
  }
  return target;
}

// Fonction principale AMÉLIORÉE
async function handleProxyRequest(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
  method: string
) {
  const { path } = await context.params;
  
  // 🔥 NOUVEAU : Détecter si on doit utiliser API_URLW
  const isWSEndpoint = path[path.length - 1] === "ws-url";
  const API_URL = isWSEndpoint 
    ? process.env.API_URLW  // Pour /api/ws-url, utiliser le backend core
    : process.env.API_URL;  // Pour les autres endpoints, utiliser le relay
  
  const API_KEY = process.env.API_KEY;

  if (!API_URL) {
    return NextResponse.json(
      { 
        error: "Configuration serveur manquante",
        details: isWSEndpoint ? "API_URLW non configuré" : "API_URL non configuré"
      },
      { status: 500 }
    );
  }

  console.log(`[PROXY] Using ${isWSEndpoint ? 'API_URLW' : 'API_URL'}:`, API_URL);
  console.log(`[PROXY] Path:`, path.join('/'));

  // 🔥 CORRECTION : Construire l'URL avec query params
  const backendPath = "/" + path.join("/");
  
  // Construire l'URL complète avec query params
  const url = new URL(backendPath, API_URL);
  
  // 🔥 CRITIQUE : Transmettre les query params au backend
  const searchParams = req.nextUrl.searchParams;
  
  if (searchParams.toString()) {
    url.search = searchParams.toString();
  }

  const targetUrl = url.toString();
  console.log(`[PROXY] Target URL:`, targetUrl);

  try {
    // Récupérer le corps pour les méthodes qui en ont besoin
    let body: BodyInit | undefined;
    const contentType = req.headers.get("content-type");
    
    if (method !== "GET" && method !== "HEAD") {
      if (contentType?.includes("application/json")) {
        body = await req.text();
      } else if (contentType?.includes("multipart/form-data")) {
        body = await req.formData();
      } else if (contentType?.includes("application/x-www-form-urlencoded")) {
        body = await req.text();
      } else {
        body = await req.blob();
      }
    }

    // Headers pour le backend
    const backendHeaders: Record<string, string> = {
      ...(API_KEY && { "X-API-KEY": API_KEY }),

      // Headers originaux
      ...(req.headers.get("origin") && {"x-frontend-origin": req.headers.get("origin")!}),
      ...(req.headers.get("host") && {"x-frontend-host": req.headers.get("host")!}),
      ...(req.headers.get("Accept") && { "Accept": req.headers.get("Accept")! }),
      ...(req.headers.get("Content-Type") && { "Content-Type": req.headers.get("Content-Type")! }),
      ...(req.headers.get("Authorization") && { "Authorization": req.headers.get("Authorization")! }),
      
      // 🔥 CRITIQUE : Transmettre les cookies du navigateur au backend
      ...(req.headers.get("Cookie") && { "Cookie": req.headers.get("Cookie")! }),
    };

    // Options de fetch
    const fetchOptions: RequestInit = {
      method,
      headers: backendHeaders,
      ...(body && { body }),
    };

    const res = await fetch(targetUrl, fetchOptions);
    console.log(`[PROXY] Backend response:`, res.status, res.statusText);

    // Traiter la réponse
    if (!res.ok) {
      const errorText = await res.text();
      console.error(`[PROXY] Backend error:`, errorText);
      
      return new NextResponse(errorText || "Erreur backend", {
        status: res.status,
        headers: copyHeaders(res.headers),
      });
    }

    // 🔥 CRITIQUE : Copier TOUS les headers du backend
    const responseHeaders = copyHeaders(res.headers);
    
    // ✅ CORRECTION : Ajouter les headers CORS nécessaires
    const origin = req.headers.get("origin");
    responseHeaders.set("Access-Control-Allow-Origin", origin || "*");
    responseHeaders.set("Access-Control-Allow-Credentials", "true");
    responseHeaders.set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    responseHeaders.set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-API-KEY, Cookie");
    
    // Pour les images et fichiers binaires
    const resContentType = res.headers.get("content-type") || "";
    if (resContentType.includes("image/") || 
        resContentType.includes("application/octet-stream")) {
      
      const data = await res.arrayBuffer();
      return new NextResponse(data, {
        status: res.status,
        headers: responseHeaders,
      });
    }

    // Pour tout le reste (JSON, text, etc.)
    const data = await res.text(); 
    
    return new NextResponse(data, {
      status: res.status,
      headers: responseHeaders,
    });

  } catch (error) {
    console.error(`[PROXY] Fetch error:`, error);
    return NextResponse.json(
      { 
        error: "Erreur de connexion au backend",
        details: error instanceof Error ? error.message : String(error)
      },
      { status: 500 }
    );
  }
}

// Export handlers
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return handleProxyRequest(req, context, "GET");
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return handleProxyRequest(req, context, "POST");
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return handleProxyRequest(req, context, "PUT");
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return handleProxyRequest(req, context, "DELETE");
}

export async function OPTIONS(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  // Handler pour les pré-vols CORS
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': req.headers.get('origin') || '*',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-API-KEY, Cookie',
    },
  });
}