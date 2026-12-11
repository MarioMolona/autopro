/** Plantillas de tarjeta para el equipo de contenido. */
export const CARD_TEMPLATES = [
  {
    id: 'youtube',
    name: 'Video de YouTube',
    icon: '🎬',
    priority: 'medium',
    labelNames: ['GUION', 'SEO'],
    description:
      'Tema:\nObjetivo del video:\nAudiencia:\nGancho (primeros 10 segundos):\nLlamado a la acción:\nEnlace de referencias:',
    subtasks: [
      'Investigar tema y referencias',
      'Escribir guion',
      'Revisión editorial del guion',
      'Grabación',
      'Edición',
      'Miniatura y título (SEO)',
      'Revisión final',
      'Programar y publicar',
    ],
  },
  {
    id: 'reel',
    name: 'Reel / Short',
    icon: '📱',
    priority: 'medium',
    labelNames: ['GUION'],
    description:
      'Plataforma (TikTok / Instagram / YouTube Shorts):\nIdea en una frase:\nGancho (primer segundo):\nMúsica o audio:\nTexto en pantalla:',
    subtasks: [
      'Definir idea y gancho',
      'Guion corto',
      'Grabar',
      'Editar (subtítulos y música)',
      'Aprobación',
      'Publicar',
    ],
  },
  {
    id: 'blog',
    name: 'Artículo de blog',
    icon: '📝',
    priority: 'low',
    labelNames: ['SEO', 'INVESTIGACIÓN'],
    description:
      'Palabra clave principal:\nObjetivo del artículo:\nLongitud aproximada:\nFuentes:\nEnlaces internos sugeridos:',
    subtasks: [
      'Investigar palabra clave',
      'Esquema (títulos H2/H3)',
      'Redactar borrador',
      'Revisión editorial',
      'Imágenes y formato',
      'Optimización SEO',
      'Publicar',
    ],
  },
];
