// Lo llama la base de datos cada vez que se crea una notificación (migración 007).
// Solo acepta llamadas con el secreto compartido; envía el aviso a los dispositivos del destinatario.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
webpush.setVapidDetails(Deno.env.get("VAPID_SUBJECT")!, Deno.env.get("VAPID_PUBLIC_KEY")!, Deno.env.get("VAPID_PRIVATE_KEY")!);

function safeEqual(a: string, b: string) {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

function buildMessage(n: { type: string; payload: Record<string, string> | null }) {
  const p = n.payload ?? {};
  const url = "/";
  switch (n.type) {
    case "mention": {
      const where = ({ description: "una descripción", subtask: "una subtarea", comment: "un comentario" } as Record<string, string>)[p.area ?? ""];
      return { title: "Te mencionaron", body: `${p.mentionedBy ?? "Alguien"} te mencionó en ${where ? where + " de " : ""}"${p.cardTitle ?? "una tarjeta"}"`, url };
    }
    case "assignment": return { title: "Nueva tarjeta asignada", body: `${p.assignedBy ?? "Alguien"} te asignó "${p.cardTitle ?? "una tarjeta"}"`, url };
    case "card_moved": return { title: "Tarjeta en movimiento", body: `"${p.cardTitle ?? "Una tarjeta"}" pasó a "${p.columnName ?? "otra columna"}"`, url };
    case "security": return { title: "Alerta de seguridad", body: p.message ?? "Revisa AutoPro", url };
    default: return { title: "AutoPro", body: "Tienes una notificación nueva", url };
  }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const given = req.headers.get("x-webhook-secret") ?? "";
  const { data: cfg } = await admin.from("push_config").select("webhook_secret").eq("id", true).maybeSingle();
  if (!cfg || !given || !safeEqual(given, cfg.webhook_secret)) return new Response("Unauthorized", { status: 401 });

  const { notificationId } = await req.json().catch(() => ({}));
  if (!notificationId) return new Response("Bad request", { status: 400 });

  // El contenido sale de la base de datos, no de lo que mande quien llama.
  const { data: n } = await admin.from("notifications").select("userId,type,payload").eq("id", notificationId).maybeSingle();
  if (!n) return new Response(JSON.stringify({ sent: 0 }), { headers: { "Content-Type": "application/json" } });

  const { data: subs } = await admin.from("push_subscriptions")
    .select("id,endpoint,p256dh,auth").eq("userId", n.userId).eq("active", true);

  const payload = JSON.stringify(buildMessage(n));
  let sent = 0;
  for (const s of subs ?? []) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 3600 });
      sent++;
    } catch (err) {
      const code = (err as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await admin.from("push_subscriptions").update({ active: false }).eq("id", s.id);
    }
  }
  return new Response(JSON.stringify({ sent }), { headers: { "Content-Type": "application/json" } });
});
