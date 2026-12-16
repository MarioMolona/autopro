// Crea la cuenta propia de Claude (administrador, marcada como agente de IA).
// Requiere: TEST_ADMIN_* (para invitar) y AUTOPRO_AGENT_EMAIL / AUTOPRO_AGENT_PASSWORD (la cuenta nueva). No imprime secretos.
import { createClient } from '@supabase/supabase-js';
import { agentClient } from './_agent-client.mjs';

const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const email = process.env.AUTOPRO_AGENT_EMAIL;
const password = process.env.AUTOPRO_AGENT_PASSWORD;
if (!email || !password) throw new Error('Faltan AUTOPRO_AGENT_EMAIL y AUTOPRO_AGENT_PASSWORD');
if (password.length < 10) throw new Error('La contraseña debe tener al menos 10 caracteres');

// 1) Un admin existente crea la invitación (sin usar AUTOPRO_AGENT_*, que aún no existe)
const saved = { e: process.env.AUTOPRO_AGENT_EMAIL, p: process.env.AUTOPRO_AGENT_PASSWORD };
delete process.env.AUTOPRO_AGENT_EMAIL; delete process.env.AUTOPRO_AGENT_PASSWORD;
const admin = await agentClient();
process.env.AUTOPRO_AGENT_EMAIL = saved.e; process.env.AUTOPRO_AGENT_PASSWORD = saved.p;
const { data: token, error: e1 } = await admin.rpc('create_invitation', { p_role: 'admin', p_hours: 1, p_note: 'Cuenta del agente Claude' });
if (e1) throw new Error('create_invitation: ' + e1.message);

// 2) Se registra la cuenta nueva y acepta la invitación
const me = createClient(url, key, { auth: { persistSession: false } });
let { data: su, error: e2 } = await me.auth.signUp({ email, password });
if (e2 && !/already/i.test(e2.message)) throw new Error('signUp: ' + e2.message);
if (!su?.session) { const r = await me.auth.signInWithPassword({ email, password }); if (r.error) throw new Error('login: ' + r.error.message); }
const { error: e3 } = await me.rpc('accept_invitation', { p_token: token, p_full_name: 'Claude (asistente)' });
if (e3) throw new Error('accept_invitation: ' + e3.message);

// 3) Se marca como agente de IA (lo hace el admin que invitó)
const { error: e4 } = await admin.from('users').update({ isAiAgent: true }).eq('email', email.toLowerCase());
console.log(e4 ? 'Cuenta creada, pero no se pudo marcar como agente IA: ' + e4.message : 'Cuenta de Claude creada (admin, agente IA).');
