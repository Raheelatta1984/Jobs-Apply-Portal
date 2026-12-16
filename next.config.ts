import type { NextConfig } from "next";

// Arena's live preview is embedded from an e2b.app host. Only relax frame
// embedding when the preview environment explicitly opts in; production keeps
// same-origin framing and the stricter header.
const allowPreviewFrame = process.env.ALLOW_PREVIEW_FRAME === "1";

const securityHeaders = [
	{ key: "X-Content-Type-Options", value: "nosniff" },
	...(allowPreviewFrame
		? []
		: [{ key: "X-Frame-Options", value: "SAMEORIGIN" }]),
	{ key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
	{
		key: "Permissions-Policy",
		value: "camera=(), microphone=(), geolocation=()",
	},
	{
		key: "Content-Security-Policy",
		value:
			"default-src 'self'; base-uri 'self'; form-action 'self'; " +
			`frame-ancestors 'self'${allowPreviewFrame ? " https://*.e2b.app" : ""}; ` +
			"object-src 'none'; img-src 'self' data: blob:; font-src 'self' data:; " +
			"style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; " +
			"connect-src 'self' https://*.supabase.co wss://*.supabase.co",
	},
];

const nextConfig: NextConfig = {
	poweredByHeader: false,
	async headers() {
		return [{ source: "/(.*)", headers: securityHeaders }];
	},
};

export default nextConfig;
