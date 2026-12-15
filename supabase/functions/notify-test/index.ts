// Envía una notificación de prueba al usuario que la pide (a sus propios dispositivos).
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
webpush.setVapidDetails(Deno.env.get("VAPID_SUBJECT")!, Deno.env.get("VAPID_PUBLIC_KEY")!, Deno.env.get("VAPID_PRIVATE_KEY")!);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  // Quién es: se toma del token de sesión, nunca del cuerpo de la petición.
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer /i, "");
  const { data: auth } = await admin.auth.getUser(token);
  const email = auth?.user?.email?.toLowerCase();
  if (!email) return json({ error: "Sin sesión" }, 401);

  const { data: profile } = await admin.from("users").select("id,isActive").ilike("email", email).maybeSingle();
  if (!profile || profile.isActive === false) return json({ error: "Cuenta sin acceso" }, 403);

  const { data: subs } = await admin.from("push_subscriptions")
    .select("id,endpoint,p256dh,auth").eq("userId", profile.id).eq("active", true);

  const payload = JSON.stringify({ title: "AutoPro", body: "¡Las notificaciones funcionan! 🎉", url: "/" });
  let sent = 0;
  for (const s of subs ?? []) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 300 });
      sent++;
    } catch (err) {
      const code = (err as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await admin.from("push_subscriptions").update({ active: false }).eq("id", s.id);
    }
  }
  return json({ sent, devices: subs?.length ?? 0 });
});
