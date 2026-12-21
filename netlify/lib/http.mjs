/* Réponses JSON et contrôles communs des fonctions serveur. */
export const json = (status, body, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers }
  });

export const fail = (status, message, extra = {}) => json(status, { error: message, ...extra });

/* Lit un corps JSON de taille raisonnable, sinon null */
export async function readJson(req, maxBytes = 20000) {
  const text = await req.text();
  if (!text || text.length > maxBytes) return null;
  try { return JSON.parse(text); } catch { return null; }
}

/* Refuse les appels venant d'un autre site (protection CSRF simple) */
export function sameOrigin(req, site) {
  const origin = req.headers.get('origin');
  if (!origin) return true; // appels serveur à serveur ou anciens navigateurs
  try {
    const o = new URL(origin).origin;
    return o === new URL(site).origin || o === new URL(req.url).origin;
  } catch { return false; }
}

export const clientIp = (req, context) =>
  (context && context.ip) || req.headers.get('x-nf-client-connection-ip') || req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'inconnu';

/* Message lisible pour la cliente à partir d'une erreur PostgreSQL levée par nos fonctions */
export function dbMessage(error) {
  const code = error && error.code;
  if (code === 'P0400' || code === 'P0409') return { status: code === 'P0409' ? 409 : 400, message: error.message };
  return { status: 500, message: 'Une erreur est survenue. Merci de réessayer.' };
}

/* Petites validations des champs saisis */
export const str = (v, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
export function address(a) {
  if (!a || typeof a !== 'object') return null;
  const out = {
    full_name: str(a.full_name, 120), line1: str(a.line1, 200), line2: str(a.line2, 200),
    postal_code: str(a.postal_code, 12), city: str(a.city, 100),
    country: /^[A-Z]{2}$/.test(a.country || '') ? a.country : 'FR', phone: str(a.phone, 30)
  };
  return out.full_name && out.line1 && out.postal_code && out.city ? out : null;
}
