import { supabase } from './supabase';

// Helper to convert VAPID string to Uint8Array for the subscription
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, '+')
    .replace(/_/g, '/');

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;

/** Texto que explica por qué no se pueden activar las notificaciones aquí (o null si sí se puede). */
export function pushUnavailableReason() {
  if (isIOS() && !isStandalone()) {
    return 'En iPhone las notificaciones solo funcionan con la app instalada: toca Compartir → "Añadir a pantalla de inicio" y ábrela desde ese icono.';
  }
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    return 'Este navegador no admite notificaciones push. Prueba con Chrome, Edge, Firefox o la app instalada.';
  }
  return null;
}

export async function checkPushSubscription() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    return false;
  }
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();
  return !!subscription;
}

export async function subscribeToPush(userId) {
  const reason = pushUnavailableReason();
  if (reason) throw new Error(reason);

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('Permiso denegado para notificaciones.');
  }

  // 1. Fetch public VAPID key from Edge Function to keep it out of frontend bundle
  const { data: vapidData, error: vapidError } = await supabase.functions.invoke('get-vapid-public-key');
  if (vapidError || !vapidData?.publicKey) {
    throw new Error('No se pudo obtener la clave VAPID pública: ' + (vapidError?.message || 'respuesta vacía'));
  }

  const registration = await navigator.serviceWorker.ready;
  
  // 2. Subscribe
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(vapidData.publicKey)
  });

  // 3. Save to database
  const subJSON = subscription.toJSON();
  const { error: dbError } = await supabase.from('push_subscriptions').upsert({
    userId,
    endpoint: subJSON.endpoint,
    p256dh: subJSON.keys.p256dh,
    auth: subJSON.keys.auth,
    userAgent: navigator.userAgent,
    active: true
  }, { onConflict: 'endpoint' });

  if (dbError) {
    throw dbError;
  }
  
  return true;
}

export async function testPushNotification(userId) {
  // We can just invoke the edge function for a test ping, or insert a mock row in notifications
  // For push, we invoke an edge function directly.
  const { data, error } = await supabase.functions.invoke('notify-test', { body: {} });
  if (error) throw new Error(error.message);
  return data; // { sent, devices }
}

/** Estado del permiso de notificaciones de este navegador: 'granted' | 'denied' | 'default' | 'unsupported'. */
export function notificationPermission() {
  return 'Notification' in window ? Notification.permission : 'unsupported';
}

/** Prueba local, sin servidor: muestra una notificación desde este mismo navegador. */
export async function localTestNotification() {
  if (!('Notification' in window) || !('serviceWorker' in navigator)) {
    throw new Error('Este navegador no admite notificaciones.');
  }
  const perm = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
  if (perm !== 'granted') {
    throw new Error(`El permiso de notificaciones de este sitio está en "${perm === 'denied' ? 'Bloqueado' : 'Sin decidir'}". Haz clic en el candado de la barra de direcciones → Notificaciones → Permitir.`);
  }
  const reg = await navigator.serviceWorker.ready;
  await reg.showNotification('AutoPro (prueba local)', {
    body: 'Si ves esto, tu equipo sí muestra notificaciones.',
    icon: '/icon-192.png',
    tag: 'autopro-local',
  });
}

/** Desactiva las notificaciones en ESTE dispositivo (el navegador deja de recibirlas y el servidor deja de enviarlas). */
export async function unsubscribeFromPush() {
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription) return;
  const endpoint = subscription.endpoint;
  await supabase.from('push_subscriptions').update({ active: false }).eq('endpoint', endpoint);
  await subscription.unsubscribe();
}
