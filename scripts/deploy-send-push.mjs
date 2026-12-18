#!/usr/bin/env node
// Despliega la función "send-push" (texto de las notificaciones push) en Supabase.
// Usa el token de la API de gestión que el proxy inyecta (no se imprime nada secreto).
// Ejecutar con: NODE_USE_ENV_PROXY=1 node scripts/deploy-send-push.mjs  (en la nube Node necesita esa variable para usar el proxy).
// Es idempotente: si el servidor ya tiene el código actual, no hace nada.
import fs from 'node:fs';

const REF = 'kfxnpnwpdgdswvywjnhu';
const API = `https://api.supabase.com/v1/projects/${REF}`;
const source = fs.readFileSync(new URL('../supabase/functions/send-push/index.ts', import.meta.url), 'utf8');

const info = await fetch(`${API}/functions/send-push`).then((r) => r.json());
if (info?.verify_jwt !== false) throw new Error('Se esperaba verify_jwt=false en send-push; no se despliega por seguridad. Estado: ' + JSON.stringify({ verify_jwt: info?.verify_jwt }));

const current = await fetch(`${API}/functions/send-push/body`).then((r) => r.text()).catch(() => '');
if (current.trim() === source.trim()) { console.log('send-push ya está actualizado. Nada que hacer.'); process.exit(0); }

const form = new FormData();
form.append('metadata', JSON.stringify({ entrypoint_path: 'index.ts', name: 'send-push', verify_jwt: false }));
form.append('file', new Blob([source], { type: 'application/typescript' }), 'index.ts');
const res = await fetch(`${API}/functions/deploy?slug=send-push`, { method: 'POST', body: form });
const out = await res.text();
if (!res.ok) throw new Error(`Falló el despliegue (${res.status}): ${out.slice(0, 300)}`);

const after = await fetch(`${API}/functions/send-push`).then((r) => r.json());
console.log(`send-push desplegada: versión ${info.version} → ${after.version}, verify_jwt=${after.verify_jwt}, estado=${after.status}`);
if (after.verify_jwt !== false) throw new Error('¡verify_jwt cambió! Revisar manualmente.');
