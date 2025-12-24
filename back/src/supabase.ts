import { createClient } from '@supabase/supabase-js';


interface Env {
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  FRONTEND_URL: string;
  OPENAI_API_KEY?: string;
}

export const getSupabaseServiceRoleUser = (c: { env: Env }) => {
  console.log(c.env);
  const supabaseUrl = c.env.SUPABASE_URL;
  const supabaseAnonKey = c.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    console.error('Supabase設定が正しくありません');
    throw new Error('Supabase設定が正しくありません');
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey);
  return supabase
};
