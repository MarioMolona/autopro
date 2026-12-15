// Cliente de Supabase para los scripts del agente (Claude). Usa las variables de entorno; nunca imprime secretos.
import { createClient } from '@supabase/supabase-js';

export async function agentClient() {
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const email = process.env.AUTOPRO_AGENT_EMAIL || process.env.TEST_ADMIN_EMAIL;
  const password = process.env.AUTOPRO_AGENT_PASSWORD || process.env.TEST_ADMIN_PASSWORD;
  if (!url || !key || !email || !password) {
    throw new Error('Faltan variables: VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY y TEST_ADMIN_EMAIL/TEST_ADMIN_PASSWORD (o AUTOPRO_AGENT_*).');
  }
  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: true } });
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error('No se pudo iniciar sesión: ' + error.message);
  return supabase;
}
