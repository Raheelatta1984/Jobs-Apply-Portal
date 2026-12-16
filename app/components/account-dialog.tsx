"use client";

import { type FormEvent, useState } from "react";
import { LockKeyhole, X } from "lucide-react";

type AccountDialogProps = {
	busy: boolean;
	message: string;
	onSubmit: (email: string, password: string, mode: "signin" | "signup") => Promise<void>;
	onClose: () => void;
};

export default function AccountDialog({ busy, message, onSubmit, onClose }: AccountDialogProps) {
	const [mode, setMode] = useState<"signin" | "signup">("signin");
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");

	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		await onSubmit(email.trim(), password, mode);
	}

	return (
		<div className="workspace-dialog-backdrop" role="presentation">
			<section className="workspace-dialog account-dialog" role="dialog" aria-modal="true" aria-labelledby="account-dialog-title">
				<header className="workspace-dialog-head">
					<div>
						<div className="workspace-eyebrow"><LockKeyhole size={13} /> SECURE ACCOUNT</div>
						<h2 id="account-dialog-title">{mode === "signin" ? "Welcome back." : "Create your workspace."}</h2>
						<p>Sync your candidate profile, CVs and company directory with your private account.</p>
					</div>
					<button className="workspace-icon-button" type="button" onClick={onClose} aria-label="Close sign-in dialog"><X size={19} /></button>
				</header>
				<form className="account-form" onSubmit={submit}>
					<label>Email address<input autoComplete="email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label>
					<label>Password<input autoComplete={mode === "signin" ? "current-password" : "new-password"} type="password" required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" /></label>
					{message && <p className="account-message" role="status">{message}</p>}
					<button className="workspace-primary-button account-submit" type="submit" disabled={busy}>{busy ? "Working…" : mode === "signin" ? "Sign in" : "Create account"}</button>
					<p className="account-security-note"><LockKeyhole size={13} /> Account authentication is handled by Supabase. CV storage uses a private, owner-scoped bucket.</p>
					<div className="account-mode-switch">{mode === "signin" ? "New to Pathway?" : "Already have an account?"}<button type="button" onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); }}>{mode === "signin" ? "Create account" : "Sign in"}</button></div>
				</form>
			</section>
		</div>
	);
}
