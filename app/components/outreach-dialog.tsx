"use client";

import { useMemo, useState } from "react";
import {
	FileText,
	LockKeyhole,
	Mail,
	Send,
	ShieldCheck,
	X,
} from "lucide-react";
import { countryName } from "../lib/countries";
import type { Employer, Profile, ResumeRecord } from "../lib/workspace-types";

type Draft = { employerId: string; subject: string; text: string };
type OutreachDialogProps = {
	companies: Employer[];
	profile: Profile;
	resumes: ResumeRecord[];
	accountConnected: boolean;
	serviceReady: boolean;
	sending: boolean;
	onSend: (drafts: Draft[], resume: ResumeRecord | null) => Promise<string>;
	onDownloadResume: (resume: ResumeRecord) => void;
	onClose: () => void;
};

function makeDraft(profile: Profile, company: Employer): Draft {
	const candidateName = profile.name.trim() || "[Your name]";
	const role = company.roleTitle.trim() || profile.targetRole.trim() || "the advertised role";
	const years = profile.years.trim() ? ` with ${profile.years.trim()} years of experience` : "";
	const visa = profile.visaSponsorshipRequired
		? "I would be grateful if you could confirm whether applicants requiring visa support are eligible for this role."
		: "I would be grateful if you could share the next steps and any role-specific eligibility requirements.";
	const remote = profile.remoteInterviewPreferred
		? "As I am currently based overseas, I would welcome the opportunity for an initial remote interview if available."
		: "I would welcome the opportunity to discuss the role and its requirements.";
	const summary = profile.summary.trim() || "I would welcome the opportunity to discuss my background and how it may align with your team’s needs.";
	const contactDetails = [profile.email.trim(), profile.phone.trim(), profile.linkedinUrl.trim()].filter(Boolean).join(" · ");
	const text = [
		`Dear Recruitment Team at ${company.name},`,
		"",
		`I am writing to apply for the ${role} role${company.city ? ` in ${company.city}` : ""}. Listing: ${company.jobUrl}. I am currently a ${profile.currentRole.trim() || "professional"}${profile.country ? ` based in ${profile.country}` : ""}${years}.`,
		"",
		summary,
		"",
		"I have reviewed the advertised role and would welcome the opportunity to discuss how my experience may meet your needs.",
		visa,
		remote,
		"",
		company.visaSupportStatus === "confirmed" ? "I note the employer has indicated visa support is available; I will confirm the specific pathway and eligibility requirements with you." : "I will confirm any work authorisation requirements directly with the employer and relevant authorities.",
		"",
		"Thank you for your time and consideration. I look forward to hearing from you.",
		"",
		"Kind regards,",
		candidateName,
		contactDetails,
		"",
		"Please let me know if you would like any further information.",
	].join("\n");
	return {
		employerId: company.id,
		subject: `Application — ${role} | ${candidateName}`,
		text,
	};
}

export default function OutreachDialog({
	companies,
	profile,
	resumes,
	accountConnected,
	serviceReady,
	sending,
	onSend,
	onDownloadResume,
	onClose,
}: OutreachDialogProps) {
	const [activeId, setActiveId] = useState(companies[0]?.id ?? "");
	const [drafts, setDrafts] = useState<Draft[]>(() => companies.map((company) => makeDraft(profile, company)));
	const [resumeId, setResumeId] = useState(resumes.find((resume) => resume.isBase)?.id ?? "");
	const [approved, setApproved] = useState(false);
	const [result, setResult] = useState("");
	const activeCompany = companies.find((company) => company.id === activeId) ?? companies[0];
	const activeDraft = drafts.find((draft) => draft.employerId === activeCompany?.id);
	const selectedResume = useMemo(() => resumes.find((resume) => resume.id === resumeId) ?? null, [resumes, resumeId]);
	const canSend = accountConnected && serviceReady && approved && Boolean(profile.name.trim()) && Boolean(profile.email.trim()) && !sending && drafts.length > 0;
	const profileEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email.trim());

	function updateDraft(key: "subject" | "text", value: string) {
		setDrafts((current) => current.map((draft) => draft.employerId === activeId ? { ...draft, [key]: value } : draft));
	}

	async function send() {
		if (!canSend || !profileEmailValid) return;
		const message = await onSend(drafts, selectedResume);
		setResult(message);
		setApproved(false);
	}

	return (
		<div className="workspace-dialog-backdrop" role="presentation">
			<section className="workspace-dialog outreach-dialog" role="dialog" aria-modal="true" aria-labelledby="outreach-dialog-title">
				<header className="workspace-dialog-head">
					<div>
						<div className="workspace-eyebrow"><Mail size={13} /> {companies.length > 1 ? "BATCH OUTREACH · INDIVIDUAL MESSAGES" : "INDIVIDUAL OUTREACH"}</div>
						<h2 id="outreach-dialog-title">Review before you send.</h2>
						<p>{companies.length} personalized {companies.length === 1 ? "message" : "messages"}; each is sent separately, never as a shared CC/BCC.</p>
					</div>
					<button className="workspace-icon-button" type="button" onClick={onClose} aria-label="Close email review"><X size={19} /></button>
				</header>

				<div className="workspace-dialog-body outreach-body">
					<div className="outreach-alert"><ShieldCheck size={16} /><span>Only the public work email and current role you recorded for each company will be used. You stay in control—nothing is sent until you confirm below.</span></div>
					{!profileEmailValid && <div className="workspace-inline-error">Add a valid candidate email to your profile before sending.</div>}
					{!accountConnected && <div className="workspace-inline-error">Sign in to your private account to enable secure email sending.</div>}
					{accountConnected && !serviceReady && <div className="workspace-inline-error">Server email delivery is not configured yet. Set RESEND_API_KEY and RESEND_FROM_EMAIL in the deployment environment.</div>}
					{companies.length > 1 && <div className="outreach-recipient-strip">{companies.map((company, index) => <button key={company.id} type="button" className={company.id === activeId ? "outreach-recipient active" : "outreach-recipient"} onClick={() => setActiveId(company.id)}><span>{String(index + 1).padStart(2, "0")}</span>{company.name}</button>)}</div>}
					{activeCompany && activeDraft && (
						<div className="outreach-preview-block">
							<div className="outreach-to-line"><span>To</span><b>{activeCompany.contactEmail}</b><small>{activeCompany.name} · {activeCompany.roleTitle} · {countryName(activeCompany.countryCode)}</small></div>
							<label>Subject<input value={activeDraft.subject} maxLength={200} onChange={(event) => updateDraft("subject", event.target.value)} /></label>
							<label>Message<textarea rows={12} value={activeDraft.text} maxLength={12000} onChange={(event) => updateDraft("text", event.target.value)} /></label>
						</div>
						)}

					<div className="outreach-attachment-row">
						<div className="resume-file-icon"><FileText size={17} /></div>
						<div className="outreach-attachment-info"><b>{selectedResume ? selectedResume.label : "No CV attached"}</b><small>{selectedResume ? `${(selectedResume.fileSizeBytes / 1024 / 1024).toFixed(2)} MB · ${selectedResume.storage === "device" ? "uploaded to private account storage when you send" : "included as an email attachment"}` : "You can send without a CV, or attach one from your profile."}</small></div>
						{selectedResume ? <button type="button" className="resume-action" onClick={() => onDownloadResume(selectedResume)}>Download</button> : null}
						<select aria-label="Choose a CV attachment" value={resumeId} onChange={(event) => setResumeId(event.target.value)}><option value="">No CV attached</option>{resumes.map((resume) => <option key={resume.id} value={resume.id}>{resume.label}{resume.isBase ? " (default)" : ""}</option>)}</select>
					</div>

					<label className="outreach-consent"><input type="checkbox" checked={approved} onChange={(event) => setApproved(event.target.checked)} /><span>I reviewed every message, confirmed the vacancy and public business contact, and have permission to include this CV.</span></label>
					{result && <div className="outreach-result" role="status">{result}</div>}
				</div>

				<footer className="workspace-dialog-foot outreach-footer">
					<p><LockKeyhole size={14} /> Limit 10 recipients per batch · 25 sends per account per 24 hours.</p>
					<div><button className="workspace-quiet-button" type="button" onClick={onClose}>Cancel</button><button className="workspace-primary-button" type="button" onClick={() => void send()} disabled={!canSend || !profileEmailValid}>{sending ? "Sending…" : companies.length > 1 ? <><Send size={15} /> Send {companies.length} emails</> : <><Send size={15} /> Send email</>}</button></div>
				</footer>
			</section>
		</div>
	);
}
