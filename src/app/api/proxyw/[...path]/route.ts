// src/app/api/proxy/[...path]/route.ts
import { NextRequest, NextResponse } from "next/server";

// Fonction pour copier les headers proprement
function copyHeaders(source: Headers): Headers {
  const target = new Headers();
  for (const [key, value] of source.entries()) {
    target.set(key, value);
  }
  return target;
}

// Fonction principale CORRIGÉE
async function handleProxyRequest(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
  method: string
) {
  const { path } = await context.params;
  const API_URL = process.env.API_URLW;
  const API_KEY = process.env.API_KEY;

  if (!API_URL) {
    return NextResponse.json(
      { error: "Configuration serveur manquante" },
      { status: 500 }
    );
  }

  // 🔥 CORRECTION : Construire l'URL avec query params
  const backendPath = "/" + path.join("/");
  
  // Construire l'URL complète avec query params
  const url = new URL(backendPath, API_URL);
  
  // 🔥 CRITIQUE : Transmettre les query params au backend
  // Ils doivent être transmis au relay, pas ajoutés à l'URL du relay
  const searchParams = req.nextUrl.searchParams;
  
  if (searchParams.toString()) {
    // Ajouter les query params à l'URL du backend CORE (localhost:5000)
    url.search = searchParams.toString();
  }

  const targetUrl = url.toString();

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

      ...(req.headers.get("origin") && {"x-frontend-origin": req.headers.get("origin")!,}),

      ...(req.headers.get("host") && {"x-frontend-host": req.headers.get("host")!,}),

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

    // Traiter la réponse
    if (!res.ok) {
      const errorText = await res.text();
      
      return new NextResponse(errorText || "Erreur backend", {
        status: res.status,
        headers: copyHeaders(res.headers),
      });
    }

    // 🔥 CRITIQUE : Copier TOUS les headers du backend
    const responseHeaders = copyHeaders(res.headers);
    
    // ✅ CORRECTION : Ajouter les headers CORS nécessaires
    responseHeaders.set("Access-Control-Allow-Origin", req.headers.get("origin") || "*");
    responseHeaders.set("Access-Control-Allow-Credentials", "true");
    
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
    return NextResponse.json(
      { error: "Erreur de connexion au backend" },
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