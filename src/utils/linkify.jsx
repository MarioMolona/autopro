const URL_RE = /(https?:\/\/[^\s<>"']+)/gi;

/**
 * Convierte las URLs (solo http/https) de un texto en hipervínculos reales.
 * `renderPlain(texto, i)` permite seguir formateando el resto (p. ej. menciones).
 */
export function linkify(text, renderPlain = (t) => t) {
  if (!text) return text;
  return String(text).split(URL_RE).map((part, i) => {
    if (i % 2 === 1) {
      // quita puntuación final que no es parte del enlace
      const m = part.match(/^(.*?)([.,;:!?)\]]*)$/);
      const url = m[1];
      const tail = m[2];
      return (
        <span key={i}>
          <a href={url} target="_blank" rel="noopener noreferrer" className="linkified" onClick={(e) => e.stopPropagation()}>{url}</a>
          {tail}
        </span>
      );
    }
    return <span key={i}>{renderPlain(part, i)}</span>;
  });
}
