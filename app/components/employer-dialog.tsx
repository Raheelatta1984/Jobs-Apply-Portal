"use client";

import { type FormEvent, useState } from "react";
import { Building2, ShieldCheck, X } from "lucide-react";
import { countryName } from "../lib/countries";
import { industries } from "../lib/industries";
import type { Employer } from "../lib/workspace-types";
import CountryPicker from "./country-picker";

type EmployerDialogProps = {
	employer: Employer;
	saving: boolean;
	onChange: (employer: Employer) => void;
	onSave: (employer: Employer) => void;
	onClose: () => void;
};

export default function EmployerDialog({ employer, saving, onChange, onSave, onClose }: EmployerDialogProps) {
	const [validationMessage, setValidationMessage] = useState("");
	const dateValue = employer.jobClosesAt ? employer.jobClosesAt.slice(0, 10) : "";

	function update<K extends keyof Employer>(key: K, value: Employer[K]) {
		const next = { ...employer, [key]: value };
		if (key === "contactEmail" || key === "contactPhone" || key === "contactSourceUrl" || key === "name" || key === "countryCode") {
			next.contactVerified = false;
			next.contactVerifiedAt = null;
		}
		if (key === "roleTitle" || key === "jobUrl" || key === "name" || key === "countryCode") {
			next.jobVerified = false;
			next.jobVerifiedAt = null;
		}
		onChange(next);
	}

	function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (employer.jobStatus === "open" && (!employer.jobVerified || !employer.roleTitle.trim() || !employer.jobUrl.trim())) {
			setValidationMessage("An open role needs a title, direct job URL, and your recent availability check.");
			return;
		}
		if (employer.contactVerified && (!employer.contactEmail || !employer.contactSourceUrl)) {
			setValidationMessage("A verified work contact needs an email address and its official source URL.");
			return;
		}
		setValidationMessage("");
		onSave(employer);
	}

	return (
		<div className="workspace-dialog-backdrop" role="presentation">
			<section className="workspace-dialog employer-dialog" role="dialog" aria-modal="true" aria-labelledby="employer-dialog-title">
				<header className="workspace-dialog-head">
					<div>
						<div className="workspace-eyebrow"><Building2 size={13} /> COMPANY DIRECTORY</div>
						<h2 id="employer-dialog-title">{employer.name ? "Update company details." : "Add a company or role."}</h2>
						<p>Keep only public business contacts and recheck availability before applying.</p>
					</div>
					<button className="workspace-icon-button" type="button" onClick={onClose} aria-label="Close company form"><X size={19} /></button>
				</header>

				<form onSubmit={submit}>
					<div className="workspace-dialog-body">
						{validationMessage && <div className="workspace-inline-error" role="alert">{validationMessage}</div>}
						<section className="workspace-form-section">
							<div className="workspace-form-section-head"><div><b>Company</b><small>Directory entries belong to your account.</small></div></div>
							<div className="workspace-form-grid">
								<label>Company name<input required maxLength={180} value={employer.name} onChange={(event) => update("name", event.target.value)} placeholder="Company or organisation" /></label>
								<label>Industry<select required value={employer.industry} onChange={(event) => update("industry", event.target.value)}>{industries.map((industry) => <option key={industry} value={industry}>{industry}</option>)}</select></label>
								<div className="workspace-field workspace-field-wide"><span>Country</span><CountryPicker selected={employer.countryCode ? [employer.countryCode] : []} multiple={false} label="Search company country" onChange={(codes) => update("countryCode", codes[0] ?? "")} /><small className="workspace-field-hint">Current selection: {countryName(employer.countryCode)}</small></div>
								<label className="workspace-field-wide">Street / postal address<input value={employer.address} onChange={(event) => update("address", event.target.value)} placeholder="Company address" /></label>
								<label>City / town<input value={employer.city} onChange={(event) => update("city", event.target.value)} placeholder="City" /></label>
								<label>State / region<input value={employer.region} onChange={(event) => update("region", event.target.value)} placeholder="Region" /></label>
								<label>Postcode<input value={employer.postalCode} onChange={(event) => update("postalCode", event.target.value)} placeholder="Postcode" /></label>
								<label>Company website<input type="url" value={employer.website} onChange={(event) => update("website", event.target.value)} placeholder="https://company.example" /></label>
								<label className="workspace-field-wide">Careers page<input type="url" value={employer.careersUrl} onChange={(event) => update("careersUrl", event.target.value)} placeholder="https://company.example/careers" /></label>
							</div>
						</section>

						<section className="workspace-form-section">
							<div className="workspace-form-section-head"><div><b>Public work contact</b><small>Use a published recruitment or company contact—not a guessed or private address.</small></div><span className="workspace-private-tag"><ShieldCheck size={12} /> Source required to send</span></div>
							<div className="workspace-form-grid">
								<label>Work email<input type="email" value={employer.contactEmail} onChange={(event) => update("contactEmail", event.target.value)} placeholder="careers@company.example" /></label>
								<label>Work phone / mobile<input type="tel" value={employer.contactPhone} onChange={(event) => update("contactPhone", event.target.value)} placeholder="+64 9 000 0000" /></label>
								<label className="workspace-field-wide">Official source URL<input type="url" value={employer.contactSourceUrl} onChange={(event) => update("contactSourceUrl", event.target.value)} placeholder="URL where this business contact is published" /></label>
								<label className="workspace-checkbox workspace-field-wide"><input type="checkbox" checked={employer.contactVerified} onChange={(event) => onChange({ ...employer, contactVerified: event.target.checked, contactVerifiedAt: event.target.checked ? new Date().toISOString() : null })} /> I checked that this is a current, published business contact</label>
							</div>
						</section>

						<section className="workspace-form-section">
							<div className="workspace-form-section-head"><div><b>Available role</b><small>Only a currently verified role can be included in email outreach.</small></div></div>
							<div className="workspace-form-grid">
								<label>Role title<input value={employer.roleTitle} onChange={(event) => update("roleTitle", event.target.value)} placeholder="Role title" /></label>
								<label>Role status<select value={employer.jobStatus} onChange={(event) => { const nextStatus = event.target.value as Employer["jobStatus"]; onChange({ ...employer, jobStatus: nextStatus, ...(nextStatus !== "open" ? { jobVerified: false, jobVerifiedAt: null } : {}) }); }}><option value="research">Research lead / not confirmed</option><option value="open">Open — checked recently</option><option value="closed">Closed</option></select></label>
								<label className="workspace-field-wide">Official job listing URL<input type="url" value={employer.jobUrl} onChange={(event) => update("jobUrl", event.target.value)} placeholder="Direct link to the role or application instructions" /></label>
								<label>Closing date<input type="date" value={dateValue} onChange={(event) => update("jobClosesAt", event.target.value)} /></label>
								<label>Visa support<select value={employer.visaSupportStatus} onChange={(event) => update("visaSupportStatus", event.target.value as Employer["visaSupportStatus"])}><option value="unknown">Not checked</option><option value="confirmed">Confirmed by employer</option><option value="not_supported">Not available</option></select></label>
								{employer.jobStatus === "open" && <label className="workspace-checkbox workspace-field-wide"><input type="checkbox" checked={employer.jobVerified} onChange={(event) => onChange({ ...employer, jobVerified: event.target.checked, jobVerifiedAt: event.target.checked ? new Date().toISOString() : null })} /> I checked the official listing and confirmed this role is open in the last 7 days</label>}
								<label className="workspace-field-wide">Notes<textarea rows={3} value={employer.notes} onChange={(event) => update("notes", event.target.value)} placeholder="Application requirements, follow-up notes, or other candidate-only details" /></label>
							</div>
						</section>

						<div className="workspace-research-note"><ShieldCheck size={15} /><span>Saved company details are private to your account. A role marked open is a user-entered check, not independent verification by Pathway.</span></div>
					</div>
					<footer className="workspace-dialog-foot">
						<p><ShieldCheck size={14} /> Verify contact and role details from the official source.</p>
						<div><button className="workspace-quiet-button" type="button" onClick={onClose}>Cancel</button><button className="workspace-primary-button" type="submit" disabled={saving}>{saving ? "Saving…" : "Save company"}</button></div>
					</footer>
				</form>
			</section>
		</div>
	);
}
