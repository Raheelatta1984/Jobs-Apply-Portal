import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** Browser client uses the publishable key only; private data is exposed through owner-scoped RPCs. */
export const supabaseClient =
	url && publishableKey
		? createClient(url, publishableKey, {
				auth: {
					autoRefreshToken: true,
					detectSessionInUrl: true,
					persistSession: true,
				},
			})
		: null;

/** Alias retained for the read-only public employer directory. */
export const directoryClient = supabaseClient;

export const supabaseConfigured = Boolean(url && publishableKey);
