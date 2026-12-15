/**
 * Reglas de archivos adjuntos. Para cambiarlas, edita solo este archivo.
 */
export const FILE_RULES = [
  { label: 'Imagen', exts: ['jpg', 'jpeg', 'png', 'gif', 'webp'], maxMB: 10 },
  { label: 'Audio', exts: ['mp3', 'wav', 'm4a', 'ogg'], maxMB: 25 },
  { label: 'Documento', exts: ['pdf', 'doc', 'docx'], maxMB: 25 },
  { label: 'Video', exts: ['mp4'], maxMB: 25 },
];

export const ACCEPT_ATTR = FILE_RULES.flatMap((r) => r.exts.map((e) => `.${e}`)).join(',');

export const RULES_TEXT = FILE_RULES.map(
  (r) => `${r.label}: ${r.exts.map((e) => e.toUpperCase()).join(', ')} (máx. ${r.maxMB} MB)`
).join(' · ');

/** Devuelve null si el archivo es válido, o el motivo del rechazo. */
export function validateFile(file) {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  const rule = FILE_RULES.find((r) => r.exts.includes(ext));
  if (!rule) return `"${file.name}": formato no permitido. Se aceptan ${RULES_TEXT}`;
  if (file.size > rule.maxMB * 1024 * 1024) {
    return `"${file.name}": pesa ${(file.size / 1024 / 1024).toFixed(1)} MB y el máximo para ${rule.label.toLowerCase()} es ${rule.maxMB} MB`;
  }
  return null;
}

/** Nombre seguro para guardar en el almacenamiento (sin acentos ni espacios y con prefijo aleatorio, para que no se pueda adivinar). */
export function safeFileName(name) {
  return `${crypto.randomUUID()}-${name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w.\-]+/g, '_')}`;
}

/**
 * Solo deja pasar direcciones seguras (https, blob y imágenes data:).
 * Evita que alguien guarde un adjunto con "javascript:..." para ejecutar código al hacer clic.
 */
export function safeUrl(url) {
  if (typeof url !== 'string') return '';
  const u = url.trim();
  if (/^https:\/\//i.test(u) || /^blob:/i.test(u) || /^data:image\/(png|jpe?g|gif|webp);base64,/i.test(u)) return u;
  return '';
}
