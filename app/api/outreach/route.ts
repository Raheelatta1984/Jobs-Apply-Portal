import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
const MAX_REQUEST_BYTES = 256 * 1024;
const ALLOWED_MIME_TYPES = new Set([
	"application/pdf",
	"application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

class PayloadTooLargeError extends Error {}

async function readJsonBody(request: Request) {
	const reader = request.body?.getReader();
	if (!reader) throw new SyntaxError("The request body is empty.");
	const chunks: Uint8Array[] = [];
	let totalBytes = 0;
	try {
		while (true) {
			const { done, value } = await reader.read();
			if (done) break;
			totalBytes += value.byteLength;
			if (totalBytes > MAX_REQUEST_BYTES) {
				await reader.cancel().catch(() => undefined);
				throw new PayloadTooLargeError();
			}
			chunks.push(value);
		}
	} finally {
		reader.releaseLock();
	}
	return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
}

type OutreachDraft = { employerId: string; subject: string; text: string };
type AttachmentRequest = { storagePath: string; label: string; mimeType: string; size: number } | null;

function emailConfigurationReady() {
	return Boolean(
		process.env.RESEND_API_KEY?.trim() &&
		process.env.RESEND_FROM_EMAIL?.trim() &&
		process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
		process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim(),
	);
}

export async function GET() {
	return NextResponse.json({ ready: emailConfigurationReady() }, {
		headers: { "Cache-Control": "no-store" },
	});
}

export async function POST(request: Request) {
	if (!emailConfigurationReady()) {
		return NextResponse.json({ error: "Email delivery is not configured. Set server-side Resend sender credentials and Supabase settings." }, { status: 503 });
	}
	const contentLength = Number(request.headers.get("content-length") || 0);
	if (contentLength > MAX_REQUEST_BYTES) {
		return NextResponse.json({ error: "Request is too large." }, { status: 413 });
	}
	if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
		return NextResponse.json({ error: "Send the email request as JSON." }, { status: 415 });
	}

	const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
	if (!token) return NextResponse.json({ error: "Sign in is required to send application email." }, { status: 401 });

	const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL as string;
	const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY as string;
	const authClient = createClient(supabaseUrl, publishableKey, {
		auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
	});
	const { data: authData, error: authError } = await authClient.auth.getUser(token);
	if (authError || !authData.user) {
		return NextResponse.json({ error: "Your session is invalid or expired. Sign in again." }, { status: 401 });
	}

	let parsedBody: unknown;
	try {
		parsedBody = await readJsonBody(request);
	} catch (error) {
		if (error instanceof PayloadTooLargeError) {
			return NextResponse.json({ error: "Request is too large." }, { status: 413 });
		}
		return NextResponse.json({ error: "Could not read the email request." }, { status: 400 });
	}
	if (!parsedBody || typeof parsedBody !== "object" || Array.isArray(parsedBody)) {
		return NextResponse.json({ error: "The email request must be a JSON object." }, { status: 400 });
	}
	const requestData = parsedBody as { recipients?: unknown; replyTo?: unknown; attachment?: unknown };
	if (!Array.isArray(requestData.recipients)) {
		return NextResponse.json({ error: "Recipient list must be an array." }, { status: 400 });
	}
	const drafts = requestData.recipients as OutreachDraft[];
	if (drafts.length < 1 || drafts.length > 10) {
		return NextResponse.json({ error: "Send between 1 and 10 personalized emails per batch." }, { status: 400 });
	}
	for (const draft of drafts) {
		if (
			!draft ||
			typeof draft.employerId !== "string" ||
			!UUID_PATTERN.test(draft.employerId) ||
			typeof draft.subject !== "string" ||
			draft.subject.trim().length < 1 ||
			draft.subject.trim().length > 200 ||
			/[\r\n]/.test(draft.subject) ||
			typeof draft.text !== "string" ||
			draft.text.trim().length < 1 ||
			draft.text.length > 12000
		) {
			return NextResponse.json({ error: "Each email needs a valid company, subject and message (maximum 12,000 characters)." }, { status: 400 });
		}
	}
	const replyTo = typeof requestData.replyTo === "string" ? requestData.replyTo.trim() : "";
	if (!EMAIL_PATTERN.test(replyTo)) {
		return NextResponse.json({ error: "Add a valid reply-to email in your candidate profile." }, { status: 400 });
	}

	let attachment: AttachmentRequest = null;
	if (requestData.attachment !== null && requestData.attachment !== undefined) {
		const candidate = requestData.attachment as Partial<NonNullable<AttachmentRequest>>;
		const extension = typeof candidate.label === "string" ? candidate.label.split(".").pop()?.toLocaleLowerCase() : "";
		if (
			typeof candidate.storagePath !== "string" ||
			!candidate.storagePath.startsWith(`${authData.user.id}/`) ||
			candidate.storagePath.includes("..") ||
			typeof candidate.label !== "string" ||
			candidate.label.length < 1 ||
			candidate.label.length > 180 ||
			(candidate.mimeType !== "application/pdf" && candidate.mimeType !== "application/vnd.openxmlformats-officedocument.wordprocessingml.document") ||
			!ALLOWED_MIME_TYPES.has(candidate.mimeType) ||
			!Number.isInteger(candidate.size) ||
			Number(candidate.size) < 1 ||
			Number(candidate.size) > MAX_ATTACHMENT_BYTES ||
			(extension !== "pdf" && extension !== "docx")
		) {
			return NextResponse.json({ error: "The selected CV is invalid or exceeds the 10 MB limit." }, { status: 400 });
		}
		attachment = {
			storagePath: candidate.storagePath,
			label: candidate.label,
			mimeType: candidate.mimeType,
			size: Number(candidate.size),
		};
	}

	const userClient = createClient(supabaseUrl, publishableKey, {
		auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
		global: { headers: { Authorization: `Bearer ${token}` } },
	});
	const reserved = await userClient.rpc("reserve_my_outreach", {
		p_employer_ids: drafts.map((draft) => draft.employerId),
	});
	if (reserved.error) {
		return NextResponse.json({ error: reserved.error.message || "Selected roles do not meet the current outreach checks." }, { status: 400 });
	}
	const targets = (reserved.data ?? []) as Array<{
		event_id: string;
		employer_id: string;
		company_name: string;
		contact_email: string;
		role_title: string;
		job_url: string;
	}>;
	if (targets.length !== drafts.length) {
		return NextResponse.json({ error: "Could not validate every company. No messages were sent." }, { status: 400 });
	}

	let encodedAttachment: { filename: string; content: string } | null = null;
	if (attachment) {
		const { data, error } = await userClient.storage.from("resume-files").download(attachment.storagePath);
		if (error || !data || data.size !== attachment.size || data.size > MAX_ATTACHMENT_BYTES) {
			await Promise.all(targets.map((target) => userClient.rpc("record_my_outreach_result", {
				p_event_id: target.event_id,
				p_status: "failed",
				p_provider_id: null,
				p_error: "CV could not be loaded from private storage.",
			})));
			return NextResponse.json({ error: "The CV could not be read from private storage. No email was sent." }, { status: 400 });
		}
		encodedAttachment = {
			filename: attachment.label.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(-100) || "candidate-cv",
			content: Buffer.from(await data.arrayBuffer()).toString("base64"),
		};
	}

	const draftsByEmployer = new Map(drafts.map((draft) => [draft.employerId, draft]));
	let sent = 0;
	let failed = 0;
	const results: Array<{ company: string; status: "sent" | "failed" }> = [];
	for (const target of targets) {
		const draft = draftsByEmployer.get(target.employer_id);
		if (!draft) continue;
		let status: "sent" | "failed" = "failed";
		let providerId: string | null = null;
		let errorMessage: string | null = null;
		try {
			const body: Record<string, unknown> = {
				from: process.env.RESEND_FROM_EMAIL,
				to: [target.contact_email],
				reply_to: replyTo,
				subject: draft.subject.trim(),
				text: draft.text,
			};
			if (encodedAttachment) body.attachments = [encodedAttachment];
			const response = await fetch("https://api.resend.com/emails", {
				method: "POST",
				headers: {
					Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
					"Content-Type": "application/json",
				},
				body: JSON.stringify(body),
				cache: "no-store",
				signal: AbortSignal.timeout(5000),
			});
			const result = await response.json().catch(() => ({})) as { id?: string; message?: string; error?: { message?: string } };
			if (!response.ok || !result.id) {
				throw new Error(result.message || result.error?.message || "Email provider rejected this message.");
			}
			status = "sent";
			providerId = result.id;
			sent += 1;
		} catch (error) {
			errorMessage = error instanceof Error ? error.message.slice(0, 500) : "Delivery failed.";
			failed += 1;
		}
		const recorded = await userClient.rpc("record_my_outreach_result", {
			p_event_id: target.event_id,
			p_status: status,
			p_provider_id: providerId,
			p_error: errorMessage,
		});
		if (recorded.error) console.error("Unable to record outreach result", { userId: authData.user.id, eventId: target.event_id, status });
		results.push({ company: target.company_name, status });
	}

	const responseStatus = sent > 0 ? 200 : 502;
	return NextResponse.json({
		sent,
		failed,
		results,
		message: sent > 0
			? `${sent} personalized message${sent === 1 ? "" : "s"} sent${failed ? `; ${failed} failed` : ""}.`
			: "No messages were delivered. Check your sender configuration and try again.",
	}, { status: responseStatus, headers: { "Cache-Control": "no-store" } });
}
