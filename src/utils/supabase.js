import { createClient } from '@supabase/supabase-js';
import { demoSupabase } from './demoSupabase';

/**
 * MODO DEMO: con VITE_DEMO_MODE=true la app usa datos de ejemplo en memoria
 * (sesión de admin, sin pedir login y sin tocar Supabase).
 * Nunca lo actives en el despliegue real.
 */
export const isDemoMode = import.meta.env.VITE_DEMO_MODE === 'true';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!isDemoMode && (!supabaseUrl || !supabaseKey)) {
  throw new Error('Supabase credentials are missing. Please check your .env file.');
}

export const supabase = isDemoMode ? demoSupabase : createClient(supabaseUrl, supabaseKey);
