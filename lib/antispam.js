// Filtros anti-spam para los formularios públicos (leads del wizard de Management).
// Corta las pruebas automáticas tipo "probe / test@example.com / wa.me/1" antes de mandar mails.

const ORIGENES_OK = ['https://chefprivado.ar', 'https://www.chefprivado.ar', 'https://metodofermento.vercel.app', 'https://www.metodofermento.com.ar', 'https://metodofermento.com.ar'];

const DOMINIOS_FALSOS = /(^|\.)(example\.(com|org|net)|test|invalid|localhost|mailinator\.com|guerrillamail\.com|yopmail\.com|tempmail\.\w+|10minutemail\.\w+|sharklasers\.com|trashmail\.\w+|euploading\.com|burpcollaborator\.net|oast\.\w+|interact\.sh)$/i;
const PALABRAS_FALSAS = /^(probe|test|testing|prueba|asdf|qwerty|admin|null|undefined|xxx+|aaa+)[\d._-]*$/i;

export const limpiar = (v, max = 120) => String(v ?? '').replace(/[<>"`]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);

export function origenValido(req) {
  const h = req.headers || {};
  const get = (k) => (typeof h.get === 'function' ? h.get(k) : h[k]) || '';
  const o = get('origin');
  const r = get('referer');
  return ORIGENES_OK.some((x) => o === x || r.startsWith(x + '/'));
}

// Devuelve null si está todo bien, o el motivo del rechazo.
export function motivoRechazo({ nombre, email, tel }) {
  const n = limpiar(nombre, 80);
  const e = String(email || '').trim().toLowerCase();
  const t = String(tel || '').replace(/\D/g, '');
  if (n.length < 2 || PALABRAS_FALSAS.test(n)) return 'nombre';
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(e)) return 'email';
  const [local, dom] = e.split('@');
  if (DOMINIOS_FALSOS.test(dom) || PALABRAS_FALSAS.test(local)) return 'email';
  if (t && (t.length < 8 || /^(\d)\1+$/.test(t))) return 'tel';
  return null;
}
