// Filtros anti-spam para los formularios públicos (leads del wizard de Management, anfitriones).
// Mismo archivo en celestia-mvp (js/antispam.js) y metodofermento (lib/antispam.js).

const ORIGENES_OK = ['https://chefprivado.ar', 'https://www.chefprivado.ar', 'https://metodofermento.vercel.app', 'https://www.metodofermento.com.ar', 'https://metodofermento.com.ar'];

const DOMINIOS_FALSOS = /(^|\.)(example\.(com|org|net)|test|invalid|localhost|mailinator\.com|guerrillamail\.com|yopmail\.com|tempmail\.\w+|10minutemail\.\w+|sharklasers\.com|trashmail\.\w+|euploading\.com|burpcollaborator\.net|oast\.\w+|interact\.sh)$/i;
const DOMINIO_CORTO = /^[a-z0-9]{1,2}\.[a-z]{2,4}$/i;            // x.com, ab.io…
const PALABRA_FALSA = /^(probe|probing|test|testing|tester|prueba|asdf|qwerty|admin|root|null|undefined|xxx+|aaa+|foo|bar|lorem|ipsum)\d*$/i;
const HEX = /^[a-z]?[0-9a-f]{6,}$/i;                              // V7162d276, 46fda799
const RAROS = /['"`;\\<>{}|]|--|\/\*|\bselect\b|\bunion\b|\bor\s+1=1/i; // pruebas de inyección

export const limpiar = (v, max = 120) => String(v ?? '').replace(/[<>"`]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);

const get = (req, k) => { const h = req.headers || {}; return (typeof h.get === 'function' ? h.get(k) : h[k]) || ''; };

export function origenValido(req) {
  const o = get(req, 'origin');
  const r = get(req, 'referer');
  return ORIGENES_OK.some((x) => o === x || r.startsWith(x + '/'));
}

// Devuelve null si está todo bien, o el motivo del rechazo.
export function motivoRechazo({ nombre, email, tel }) {
  const crudo = String(nombre || '');
  const n = limpiar(crudo, 80);
  const e = String(email || '').trim().toLowerCase();
  const t = String(tel || '').replace(/\D/g, '');
  if (n.length < 2 || RAROS.test(crudo) || (crudo.match(/\d/g) || []).length >= 3) return 'nombre';
  const palabras = n.split(/[\s._-]+/).filter(Boolean);
  if (!palabras.length || palabras.some((w) => PALABRA_FALSA.test(w) || HEX.test(w))) return 'nombre';
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(e)) return 'email';
  const [local, dom] = e.split('@');
  if (DOMINIOS_FALSOS.test(dom) || DOMINIO_CORTO.test(dom) || HEX.test(local) || local.split(/[._+-]/).some((w) => PALABRA_FALSA.test(w))) return 'email';
  if (t && (t.length < 8 || /(\d)\1{3,}/.test(t) || /5555|1234567|0123456/.test(t))) return 'tel';
  return null;
}

// Cloudflare Turnstile. Con TURNSTILE_SECRET cargada en Vercel es obligatorio; sin ella devuelve null (sin verificar).
export async function verificarCaptcha(req, token) {
  const secret = (process.env.TURNSTILE_SECRET || '').trim();
  if (!secret) return null;
  if (!token || typeof token !== 'string' || token.length > 4096) return false;
  try {
    const body = new URLSearchParams({ secret, response: token });
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
    const j = await r.json();
    if (!j.success) console.warn('turnstile rechazado', JSON.stringify({ codigos: j['error-codes'], host: j.hostname, largoClave: secret.length }));
    return !!j.success;
  } catch (e) { console.warn('turnstile error', e && e.message); return false; }
}
