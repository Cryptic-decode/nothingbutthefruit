import 'server-only';

import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

let adminClient: ReturnType<typeof createClient<Database>> | undefined;

function getRequiredEnvironmentVariable(name: string): string {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

export function createAdminClient() {
  if (adminClient) return adminClient;

  adminClient = createClient<Database>(
    getRequiredEnvironmentVariable('NEXT_PUBLIC_SUPABASE_URL'),
    getRequiredEnvironmentVariable('SUPABASE_SERVICE_ROLE_KEY'),
    {
      auth: {
        autoRefreshToken: false,
        detectSessionInUrl: false,
        persistSession: false,
      },
    }
  );

  return adminClient;
}
