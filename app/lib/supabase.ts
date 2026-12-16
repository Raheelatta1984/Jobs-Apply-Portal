import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** The client only reads the safe, public directory RPC. It never receives service-role access. */
export const directoryClient =
	url && publishableKey
		? createClient(url, publishableKey, {
				auth: {
					autoRefreshToken: false,
					detectSessionInUrl: false,
					persistSession: false,
				},
			})
		: null;
