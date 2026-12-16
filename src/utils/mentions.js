const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Regex que reconoce "@Nombre Completo" de cualquier usuario (nombres largos, con acentos o paréntesis). */
export function mentionRegex(users) {
  const names = users.map((u) => u.fullName).filter(Boolean).sort((a, b) => b.length - a.length);
  if (!names.length) return null;
  return new RegExp(`@(?:${names.map(esc).join('|')})(?![\\p{L}\\p{N}_])`, 'giu');
}

/** Usuarios mencionados con @ en un texto (sin repetir). */
export function mentionedUsers(text, users) {
  const re = mentionRegex(users);
  if (!re) return [];
  const found = new Map();
  for (const m of String(text || '').matchAll(re)) {
    const name = m[0].slice(1).toLowerCase();
    const u = users.find((x) => x.fullName.toLowerCase() === name);
    if (u) found.set(u.id, u);
  }
  return [...found.values()];
}

/** Parte un texto en trozos { text, mention } para pintar las menciones completas. */
export function splitMentions(text, users) {
  const re = mentionRegex(users);
  const out = [];
  let last = 0;
  if (re) {
    for (const m of String(text).matchAll(re)) {
      if (m.index > last) out.push({ text: text.slice(last, m.index) });
      out.push({ text: m[0], mention: true });
      last = m.index + m[0].length;
    }
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}
