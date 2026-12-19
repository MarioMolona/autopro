/**
 * Novedades de cada versión. Para publicar una nueva:
 *   1) agrega una entrada AL PRINCIPIO de CHANGELOG,
 *   2) pon `major: true` si quieres que se muestre a todos en su próximo acceso,
 *   3) sube APP_VERSION al mismo número.
 *   4) `platform: 'mobile'` o `platform: 'web'` si el cambio solo aplica a uno; sin ese campo se muestra a todos.
 */
export const APP_VERSION = '1.10.0';

export const CHANGELOG = [
  {
    version: '1.10.0',
    date: '19 de diciembre de 2026',
    title: 'Solo mis asignaciones, archivos arrastrables y etiquetas',
    major: true,
    items: [
      'Tablero: nuevo botón «Solo mis asignaciones» junto a la búsqueda para mostrar u ocultar las tarjetas de otras personas.',
      'Comentarios en orden cronológico: el más antiguo arriba y el más reciente abajo.',
      'Archivos: puedes arrastrarlos directo al texto de un comentario, de la descripción (al crear o editar una tarjeta) y de «Reportar un problema». En los reportes se agregan como enlaces.',
      'Etiquetas: los administradores pueden crear etiquetas nuevas; los usuarios comunes no pueden crear ni renombrar.',
    ],
  },
  {
    version: '1.9.0',
    date: '18 de diciembre de 2026',
    title: 'Archivo de finalizados, calendario imprimible y más',
    major: true,
    items: [
      'Archivo de finalizados: las tarjetas con más de un mes en una columna terminada se guardan cada noche en la nueva pestaña «Archivo». No se borran y el administrador puede devolverlas al tablero.',
      'Calendario: nuevo botón «Imprimir / PDF» para descargar la vista tal cual, en horizontal y lista para imprimir.',
      'Dashboard: junto a cada persona se ve su último acceso (fecha y hora).',
      'Reportar un problema: el panel se queda a la vista aunque cambies de pantalla, con lo que escribías.',
      'Crear tarjeta: descripción más grande y se puede mencionar con @ también en las subtareas (al crear y al editarlas).',
      'Las novedades ahora se muestran por plataforma (web o celular) y en el celular aparecen en un recuadro.',
    ],
  },
  {
    version: '1.8.0',
    date: '18 de diciembre de 2026',
    title: 'Recordatorio de notificaciones y panel de reportes más cómodo',
    major: true,
    items: [
      'Si en tu dispositivo no tienes las notificaciones activadas, AutoPro te lo recordará cada cierto tiempo para que no te pierdas tus asignaciones. Puedes apagar el recordatorio en tu foto → Configuración.',
      'Reportar un problema: lo que escribes ya no se pierde. Si abres otra pantalla, menú o ventana, el panel se repliega y, al cerrarlas, vuelve a aparecer con tu texto.',
    ],
  },
  {
    version: '1.7.1',
    platform: 'mobile',
    date: '17 de diciembre de 2026',
    title: 'Barra de búsqueda en celular',
    major: false,
    items: ['Se corrigió la barra de búsqueda, orden y filtros del tablero en el celular: ya no se encima con las columnas.'],
  },
  {
    version: '1.7.0',
    date: '17 de diciembre de 2026',
    title: 'Menciones por área, campos obligatorios y más',
    major: true,
    items: [
      'Ya puedes mencionar con @ también en la descripción. La notificación dice dónde te mencionaron (descripción, subtarea o comentario) y, al abrirla, esa zona se ilumina unos segundos.',
      'Las menciones se avisan 2 minutos después de cerrar la tarjeta; si la vuelves a abrir o quitas la mención, no se envía.',
      'Título, descripción, prioridad, asignado y fecha límite son obligatorios al crear y editar tarjetas.',
      'Al crear una tarjeta puedes añadir subtareas.',
      'Arriba solo aparecen las personas en línea.',
      'Con el mouse sobre una columna solo se desplaza esa columna.',
      'Reportar un problema: abre en «Redactar», la Bandeja muestra un círculo con el número, y el panel se oculta mientras ves una tarjeta (sin perder lo que escribías).',
    ],
  },
  {
    version: '1.6.0',
    date: '17 de diciembre de 2026',
    title: 'Dashboard principal, orden y mejor desplazamiento en celular',
    major: true,
    items: [
      'El Dashboard es ahora la pantalla principal (y la primera en la barra inferior del celular).',
      'Mis asignaciones muestra todas tus tarjetas (pendientes primero, luego las terminadas) y se ordena por fecha de entrega; puedes cambiarlo con «Ordenar por».',
      'El tablero también tiene «Ordenar por» junto a Filtros (por defecto, fecha de entrega).',
      'Celular: deslizar sobre una tarjeta ya no la mueve. Para moverla, mantenla presionada un instante; al acercarla al borde salta a la columna anterior o siguiente. Cada deslizamiento avanza una columna.',
    ],
  },
  {
    version: '1.5.9',
    date: '16 de diciembre de 2026',
    title: 'Menciones al editar comentarios',
    major: false,
    items: ['Al editar un comentario ya puedes mencionar con @, y quien se menciona por primera vez en la edición recibe su notificación.'],
  },
  {
    version: '1.5.8',
    date: '16 de diciembre de 2026',
    title: 'Menciones con @ corregidas',
    major: false,
    items: ['Las menciones con @ ahora se reconocen completas aunque el nombre sea largo o tenga acentos, se pintan enteras y siempre llega la notificación a la persona.'],
  },
  {
    version: '1.5.7',
    date: '16 de diciembre de 2026',
    title: 'Duplicar tarjetas completo',
    major: false,
    items: ['Al duplicar una tarjeta ahora se copia todo su contenido: descripción, prioridad, fecha, etiquetas, asignados, archivos y subtareas (sin marcar). Los comentarios y el historial no se copian.'],
  },
  {
    version: '1.5.6',
    date: '16 de diciembre de 2026',
    title: 'Menos espera si el servidor tarda',
    major: false,
    items: ['Si el servidor tarda en responder, la app lo avisa en vez de quedarse en la pantalla de carga. Además se redujo el trabajo de fondo.'],
  },
  {
    version: '1.5.5',
    date: '16 de diciembre de 2026',
    title: 'Corrección del selector de tema',
    major: false,
    items: ['El selector de tema claro/oscuro/auto aparecía duplicado en el menú de tu foto; ahora solo hay uno.'],
  },
  {
    version: '1.5.4',
    platform: 'mobile',
    date: '16 de diciembre de 2026',
    title: 'Ventanas bien colocadas en iPhone',
    major: false,
    items: ['Las tarjetas y ventanas (configuración, perfil) ahora cubren toda la pantalla en iPhone, con su botón de cerrar arriba.'],
  },
  {
    version: '1.5.3',
    date: '16 de diciembre de 2026',
    title: 'Subtareas editables y ordenables',
    major: false,
    items: [
      'Subtareas: mantén presionada una y arrástrala para cambiar el orden.',
      'El autor de una subtarea (y los administradores) puede editar su texto con el lápiz.',
      'Celular: las tarjetas ya se pueden recorrer hasta abajo y cerrar con la X sin que se desplacen fuera de la pantalla.',
    ],
  },
  {
    version: '1.5.2',
    date: '16 de diciembre de 2026',
    title: 'Enlaces en las tarjetas',
    major: false,
    items: [
      'Los enlaces (por ejemplo de Drive) en descripciones, comentarios y subtareas ahora se pueden abrir con un toque.',
      'El texto se puede seleccionar y copiar. Para editar la descripción: toca el texto o "Editar descripción".',
    ],
  },
  {
    version: '1.5.1',
    date: '16 de diciembre de 2026',
    title: 'Modo oscuro y mejoras en celular',
    major: true,
    items: [
      'Modo claro, oscuro o automático (según tu dispositivo): elígelo en el menú de tu foto.',
      'Ahora puedes mencionar con @ también en las subtareas.',
      '"Equipo en línea" muestra quién está conectado de verdad (últimos 5 minutos).',
      'Celular: las tarjetas ya no se cortan abajo, las métricas van en 2×2, la lista de @ se ve completa y puedes mover tarjetas manteniéndolas presionadas.',
    ],
  },
  {
    version: '1.5.0',
    platform: 'mobile',
    date: '16 de diciembre de 2026',
    title: 'AutoPro optimizado para celular',
    major: true,
    items: [
      'Barra de navegación abajo (Tablero, Dashboard, Calendario y Más) en lugar del menú lateral.',
      'En el tablero ves una columna por pantalla: desliza de lado o toca los nombres de arriba para saltar entre columnas.',
      'Para mover una tarjeta, ábrela y cambia el campo "Estado" (ahora también lo pueden usar los colaboradores).',
      'Tarjetas a pantalla completa, calendario en forma de agenda y usuarios en tarjetas. En computadora todo sigue igual.',
    ],
  },
  {
    version: '1.4.0',
    date: '16 de diciembre de 2026',
    title: 'Papelera y respaldos',
    major: true,
    items: [
      'Papelera (solo administradores): las tarjetas y columnas que borras se conservan 30 días y puedes restaurarlas.',
      'Cada noche se guarda un respaldo de los datos del equipo, y queda registrado quién borró o restauró cada cosa.',
    ],
  },
  {
    version: '1.3.2',
    date: '16 de diciembre de 2026',
    title: 'Todo se actualiza en tiempo real',
    major: true,
    items: [
      'Lo que haces en un dispositivo aparece solo en los demás, sin recargar: tarjetas, columnas, comentarios, subtareas, asignaciones y notificaciones.',
      'Si tu celular estaba en segundo plano o sin internet, al volver a la app se pone al día automáticamente.',
    ],
  },
  {
    version: '1.3.1',
    date: '16 de diciembre de 2026',
    title: 'Columnas nuevas y correcciones',
    major: true,
    items: [
      'Los administradores pueden crear columnas nuevas con el botón "+ Nueva columna" al final del tablero.',
      'Ya se pueden eliminar columnas con tarjetas (antes daba error) y también tarjetas que tienen personas asignadas. El aviso indica cuántas tarjetas se perderán.',
    ],
  },
  {
    version: '1.3.0',
    date: '16 de diciembre de 2026',
    title: 'Más seguridad y mejores avisos',
    major: true,
    items: [
      'Verificación en dos pasos: actívala en tu foto → Mi Perfil. Al entrar te pedirá un código de tu app autenticadora.',
      'Los administradores reciben alertas (también en el celular) cuando se crea un administrador, cambia un rol o se suspende una cuenta, y hay un registro de actividad en la pestaña Usuarios.',
      '"Reportar un problema" ahora es un panel desplegable más ligero.',
      'Notificaciones: la prueba indica a qué dispositivos llegó, e iPhone explica cómo instalar la app para recibirlas.',
    ],
  },
  {
    version: '1.2.0',
    date: '16 de diciembre de 2026',
    title: 'Reportes y mejoras de estabilidad',
    major: true,
    items: [
      'Nuevo botón "Reportar un problema" (abajo a la izquierda): cuéntanos qué falla y llega directo al administrador.',
      'Las subtareas ahora muestran quién las añadió.',
      'Al recargar la página ya no se ve la pantalla de inicio de sesión por unos segundos.',
      'Más estabilidad: corregimos casos en los que la pantalla se quedaba cargando.',
    ],
  },
  {
    version: '1.1.0',
    date: '15 de diciembre de 2026',
    title: 'Más herramientas para el equipo de contenido',
    major: true,
    items: [
      'Calendario editorial: ve las tarjetas por fecha límite y arrástralas a otro día para reprogramarlas.',
      'Subtareas dentro de cada tarjeta, con barra de progreso.',
      'Plantillas para crear tarjetas: Video de YouTube, Reel / Short y Artículo de blog.',
      'Historial de cada tarjeta: quién la creó, movió o cambió, y cuándo.',
      'Filtros por responsable, prioridad, etiqueta y fecha de vencimiento.',
      'Avisos cuando te asignan una tarjeta, y avisos cuando una tarjeta entra a una columna que lo tenga activado.',
      'Métricas en el Dashboard: atrasadas, carga por persona, tiempo por columna y terminadas por mes.',
      'Archivos adjuntos: ahora PDF, Word, MP4, JPG, PNG y MP3 (hasta 25 MB).',
      'Administradores: invitar con un enlace de un solo uso, suspender cuentas y ver la última sesión.',
      'Seguridad reforzada. Las contraseñas nuevas deben tener al menos 10 caracteres.',
    ],
  },
];

const parts = (v) => String(v).split('.').map((n) => parseInt(n, 10) || 0);

/** true si a es una versión más nueva que b. */
export function isNewer(a, b) {
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < 3; i++) {
    if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  }
  return false;
}
