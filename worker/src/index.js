const JSON_HEADERS = { "content-type": "application/json; charset=utf-8" };
let jwksCache = null;
let jwksCacheUntil = 0;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

function slugify(value) {
  return value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 100);
}

function safePublication(row, includeBody = false) {
  if (!row) return null;
  const result = {
    id: row.id, slug: row.slug, title: row.title, deck: row.deck,
    categoryId: row.category_id, category: row.category_name, format: row.format, status: row.status,
    publishedAt: row.published_at, createdAt: row.created_at, updatedAt: row.updated_at,
    wordCount: String(row.body || "").trim() ? String(row.body).trim().split(/\s+/).length : 0,
    themes: (() => { try { const value = JSON.parse(row.themes || "[]"); return Array.isArray(value) ? value : []; } catch { return []; } })(),
    caseNumber: row.case_number || null,
  };
  if (includeBody) result.body = row.body;
  return result;
}

async function getGoogleJwks(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && jwksCache && jwksCacheUntil > now) return jwksCache;
  const response = await fetch("https://www.googleapis.com/oauth2/v3/certs", {
    headers: { accept: "application/json" }
  });
  if (!response.ok) throw new Error("Could not load Google signing keys");
  jwksCache = await response.json();
  jwksCacheUntil = now + 5 * 60 * 1000;
  return jwksCache;
}

function decodeBase64Url(value) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - base64.length % 4) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}

async function verifyGoogleCredential(request, env) {
  const authorization = request.headers.get("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token || token.length > 8192 || !env.GOOGLE_CLIENT_ID || !env.EDITOR_EMAIL) return false;

  try {
    const parts = token.split(".");
    if (parts.length !== 3) return false;
    const header = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[0])));
    const claims = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[1])));
    const now = Math.floor(Date.now() / 1000);
    const validIssuer = claims.iss === "accounts.google.com" || claims.iss === "https://accounts.google.com";

    if (header.alg !== "RS256" || !header.kid || !validIssuer ||
        claims.aud !== env.GOOGLE_CLIENT_ID ||
        (claims.azp && claims.azp !== env.GOOGLE_CLIENT_ID) ||
        typeof claims.exp !== "number" || claims.exp <= now ||
        typeof claims.iat !== "number" || claims.iat > now + 60 ||
        (claims.nbf !== undefined && (typeof claims.nbf !== "number" || claims.nbf > now)) ||
        typeof claims.sub !== "string" || !claims.sub ||
        claims.email_verified !== true ||
        typeof claims.email !== "string" ||
        claims.email.toLowerCase() !== env.EDITOR_EMAIL.toLowerCase()) return false;

    let jwks = await getGoogleJwks();
    let jwk = jwks.keys?.find(key => key.kid === header.kid && key.kty === "RSA");
    // Google can rotate signing keys before the short cache expires.
    if (!jwk) {
      jwks = await getGoogleJwks(true);
      jwk = jwks.keys?.find(key => key.kid === header.kid && key.kty === "RSA");
    }
    if (!jwk) return false;
    const publicKey = await crypto.subtle.importKey("jwk", jwk, {
      name: "RSASSA-PKCS1-v1_5", hash: "SHA-256"
    }, false, ["verify"]);
    const signed = new TextEncoder().encode(parts[0] + "." + parts[1]);
    return await crypto.subtle.verify("RSASSA-PKCS1-v1_5", publicKey, decodeBase64Url(parts[2]), signed);
  } catch {
    return false;
  }
}

async function requireEditor(request, env) {
  return await verifyGoogleCredential(request, env);
}

function corsHeaders(request, env) {
  const origin = request.headers.get("origin");
  const configuredOrigins = [
    env.PUBLIC_SITE_ORIGIN || "",
    ...(env.ADMIN_ALLOWED_ORIGINS || "").split(",")
  ].map(value => value.trim()).filter(Boolean);
  const headers = {
    "access-control-allow-methods": "GET, POST, PATCH, DELETE, OPTIONS",
    "access-control-allow-headers": "content-type, authorization",
    "vary": "Origin"
  };
  if (origin && configuredOrigins.includes(origin)) {
    headers["access-control-allow-origin"] = origin;
  }
  return headers;
}

function withCors(response, request, env) {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(corsHeaders(request, env))) headers.set(key, value);
  return new Response(response.body, { status: response.status, headers });
}

async function getPublication(db, field, value) {
  const allowed = field === "slug" ? "p.slug" : "p.id";
  return await db.prepare(`SELECT p.*, c.name AS category_name FROM publications p JOIN categories c ON c.id = p.category_id WHERE ${allowed} = ?`).bind(value).first();
}

async function handleAdmin(request, env, url) {
  if (!await requireEditor(request, env)) return json({ error: "Unauthorised" }, 401);
  const db = env.DB;

  if (request.method === "GET" && url.pathname === "/api/admin/categories") {
    const { results } = await db.prepare("SELECT id, name FROM categories ORDER BY name").all();
    return json({ categories: results });
  }

  if (request.method === "GET" && url.pathname === "/api/admin/publications") {
    const { results } = await db.prepare(
      "SELECT p.*, c.name AS category_name FROM publications p JOIN categories c ON c.id = p.category_id ORDER BY p.updated_at DESC"
    ).all();
    return json({ publications: results.map(row => safePublication(row, true)) });
  }

  if (request.method === "POST" && url.pathname === "/api/admin/publications") {
    const input = await request.json();
    const title = String(input.title || "").trim();
    const deck = String(input.deck || "").trim();
    const body = String(input.body || "");
    const categoryId = String(input.categoryId || "");
    const format = "article";
    const themes = Array.isArray(input.themes) ? JSON.stringify([...new Set(input.themes.map(value => String(value).trim()).filter(Boolean))].slice(0, 12)) : "[]";
    if (!title || title.length > 180) return json({ error: "A title of 1–180 characters is required." }, 400);
    const category = await db.prepare("SELECT id FROM categories WHERE id = ?").bind(categoryId).first();
    if (!category) return json({ error: "Choose a valid category." }, 400);
    const id = crypto.randomUUID();
    const baseSlug = slugify(title) || "publication";
    let slug = baseSlug;
    let suffix = 2;
    while (await db.prepare("SELECT id FROM publications WHERE slug = ?").bind(slug).first()) {
      slug = baseSlug + "-" + suffix++;
    }
    await db.prepare(
      "INSERT INTO publications (id, slug, title, deck, body, category_id, format, status, themes, case_number) VALUES (?, ?, ?, ?, ?, ?, ?, 'draft', ?, (SELECT COALESCE(MAX(case_number), 0) + 1 FROM publications))"
    ).bind(id, slug, title, deck, body, categoryId, format, themes).run();
    return json({ publication: safePublication(await getPublication(db, "id", id), true) }, 201);
  }

  const match = url.pathname.match(/^\/api\/admin\/publications\/([a-f0-9-]+)$/i);
  if (match && request.method === "DELETE") {
    const existing = await getPublication(db, "id", match[1]);
    if (!existing) return json({ error: "Publication not found." }, 404);
    await db.prepare("DELETE FROM publications WHERE id = ?").bind(existing.id).run();
    return json({ deleted: true, id: existing.id });
  }

  if (match && request.method === "PATCH") {
    const existing = await getPublication(db, "id", match[1]);
    if (!existing) return json({ error: "Publication not found." }, 404);
    const input = await request.json();
    const title = input.title === undefined ? existing.title : String(input.title).trim();
    const deck = input.deck === undefined ? existing.deck : String(input.deck).trim();
    const body = input.body === undefined ? existing.body : String(input.body);
    const categoryId = input.categoryId === undefined ? existing.category_id : String(input.categoryId);
    const format = input.format === undefined ? existing.format : (input.format === "pdf" ? "pdf" : "article");
    const status = input.status === undefined ? existing.status : String(input.status);
    const themes = input.themes === undefined ? (existing.themes || "[]") : JSON.stringify([...new Set((Array.isArray(input.themes) ? input.themes : []).map(value => String(value).trim()).filter(Boolean))].slice(0, 12));

    if (!title || title.length > 180) return json({ error: "A title of 1–180 characters is required." }, 400);
    if (!["draft", "published", "unpublished"].includes(status)) return json({ error: "Invalid publication status." }, 400);
    const category = await db.prepare("SELECT id FROM categories WHERE id = ?").bind(categoryId).first();
    if (!category) return json({ error: "Choose a valid category." }, 400);
    const publishedAt = status === "published" ? (existing.published_at || new Date().toISOString()) : existing.published_at;
    await db.prepare(
      "UPDATE publications SET title=?, deck=?, body=?, category_id=?, format='article', status=?, published_at=?, themes=?, updated_at=datetime('now') WHERE id=?"
    ).bind(title, deck, body, categoryId, status, publishedAt, themes, existing.id).run();
    return json({ publication: safePublication(await getPublication(db, "id", existing.id), true) });
  }

  return json({ error: "Not found" }, 404);
}

async function handlePublic(request, env, url) {
  if (request.method !== "GET") return json({ error: "Method not allowed" }, 405);
  if (url.pathname === "/api/publications") {
    const { results } = await env.DB.prepare(
      "SELECT p.*, c.name AS category_name FROM publications p JOIN categories c ON c.id = p.category_id WHERE p.status = 'published' ORDER BY p.published_at DESC"
    ).all();
    return json({ publications: results.map(row => safePublication(row, false)) });
  }
  const match = url.pathname.match(/^\/api\/publications\/([a-z0-9-]+)$/i);
  if (match) {
    const row = await getPublication(env.DB, "slug", match[1]);
    if (!row || row.status !== "published") return json({ error: "Publication not found." }, 404);
    return json({ publication: safePublication(row, true) });
  }
  return json({ error: "Not found" }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(request, env) });
    try {
      let response;
      if (url.pathname.startsWith("/api/admin/")) {
        response = await handleAdmin(request, env, url);
      } else if (url.pathname.startsWith("/api/publications")) {
        response = await handlePublic(request, env, url);
      } else {
        response = json({ error: "Not found" }, 404);
      }
      return withCors(response, request, env);
    } catch (error) {
      return withCors(json({ error: "The server could not complete the request." }, 500), request, env);
    }
  }
};
