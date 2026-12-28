import { createClient } from '@supabase/supabase-js';

/**
 * Service-role client. Bypasses Row Level Security, so only import it from
 * server code (route handlers / server actions), never from a client component.
 * Returns null when the environment is not configured.
 */
export function createAdminClient() {
   const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
   const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

   if (!supabaseUrl || !serviceRoleKey) return null;

   return createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
   });
}
