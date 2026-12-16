"use client";

import { type ChangeEvent, useRef } from "react";
import {
	Check,
	Download,
	FileText,
	LockKeyhole,
	Star,
	Trash2,
	UploadCloud,
	X,
} from "lucide-react";
import { countries, countryCodeForName, countryName } from "../lib/countries";
import { industries } from "../lib/industries";
import type { Profile, ResumeRecord } from "../lib/workspace-types";
import CountryPicker from "./country-picker";

type ProfileDialogProps = {
	profile: Profile;
	resumes: ResumeRecord[];
	cloudAccount: boolean;
	saving: boolean;
	uploading: boolean;
	onChange: (profile: Profile) => void;
	onUpload: (file: File) => void;
	onSetBase: (resume: ResumeRecord) => void;
	onDeleteResume: (resume: ResumeRecord) => void;
	onDownloadResume: (resume: ResumeRecord) => void;
	onSave: () => void;
	onClose: () => void;
};

const allowedTypes = new Set([
	"application/pdf",
	"application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

export default function ProfileDialog({
	profile,
	resumes,
	cloudAccount,
	saving,
	uploading,
	onChange,
	onUpload,
	onSetBase,
	onDeleteResume,
	onDownloadResume,
	onSave,
	onClose,
}: ProfileDialogProps) {
	const fileInput = useRef<HTMLInputElement>(null);
	const currentCountryCode = countryCodeForName(profile.country);

	function update<K extends keyof Profile>(key: K, value: Profile[K]) {
		onChange({ ...profile, [key]: value });
	}

	function handleFile(event: ChangeEvent<HTMLInputElement>) {
		const file = event.target.files?.[0];
		if (!file) return;
		const extension = file.name.split(".").pop()?.toLocaleLowerCase();
		if (
			!allowedTypes.has(file.type) &&
			!(extension === "pdf" || extension === "docx")
		) {
			window.alert("Choose a PDF or DOCX CV file.");
			event.target.value = "";
			return;
		}
		if (file.size > 10 * 1024 * 1024) {
			window.alert("CV files must be 10 MB or smaller.");
			event.target.value = "";
			return;
		}
		onUpload(file);
		event.target.value = "";
	}

	return (
		<div className="workspace-dialog-backdrop" role="presentation">
			<section className="workspace-dialog profile-dialog" role="dialog" aria-modal="true" aria-labelledby="profile-dialog-title">
				<header className="workspace-dialog-head">
					<div>
						<div className="workspace-eyebrow"><span className="workspace-eyebrow-dot" /> CANDIDATE PROFILE</div>
						<h2 id="profile-dialog-title">Your details, ready when you are.</h2>
						<p>Save once. Your details will prefill future applications and messages.</p>
					</div>
					<button className="workspace-icon-button" type="button" onClick={onClose} aria-label="Close profile">
						<X size={19} />
					</button>
				</header>

				<div className="workspace-dialog-body">
					<section className="workspace-form-section">
						<div className="workspace-form-section-head">
							<div><b>Personal details</b><small>Used to personalize your application drafts.</small></div>
							<span className="workspace-private-tag"><LockKeyhole size={12} /> Private</span>
						</div>
						<div className="workspace-form-grid">
							<label>Full name<input autoComplete="name" value={profile.name} onChange={(event) => update("name", event.target.value)} placeholder="Your full name" /></label>
							<label>Email address<input autoComplete="email" type="email" value={profile.email} onChange={(event) => update("email", event.target.value)} placeholder="you@example.com" /></label>
							<label>Mobile / phone<input autoComplete="tel" type="tel" value={profile.phone} onChange={(event) => update("phone", event.target.value)} placeholder="+61 400 000 000" /></label>
							<label>LinkedIn profile<input type="url" value={profile.linkedinUrl} onChange={(event) => update("linkedinUrl", event.target.value)} placeholder="https://www.linkedin.com/in/you" /></label>
							<label className="workspace-field-wide">Street address<input autoComplete="street-address" value={profile.address} onChange={(event) => update("address", event.target.value)} placeholder="Street address (optional)" /></label>
							<label>City / town<input autoComplete="address-level2" value={profile.city} onChange={(event) => update("city", event.target.value)} placeholder="City" /></label>
							<label>State / region<input autoComplete="address-level1" value={profile.region} onChange={(event) => update("region", event.target.value)} placeholder="State or region" /></label>
							<label>Postcode<input autoComplete="postal-code" value={profile.postalCode} onChange={(event) => update("postalCode", event.target.value)} placeholder="Postcode" /></label>
							<div className="workspace-field">
								<span>Current country</span>
								<CountryPicker selected={currentCountryCode ? [currentCountryCode] : []} multiple={false} label="Search current country" onChange={(codes) => update("country", codes[0] ? countryName(codes[0]) : "")} />
							</div>
						</div>
					</section>

					<section className="workspace-form-section">
						<div className="workspace-form-section-head">
							<div><b>Role preferences</b><small>Choose multiple destinations and industries.</small></div>
							<span className="workspace-count-tag">{countries.length} countries</span>
						</div>
						<div className="workspace-form-grid">
							<label>Current role<input value={profile.currentRole} onChange={(event) => update("currentRole", event.target.value)} placeholder="e.g. Primary teacher" /></label>
							<label>Target role<input value={profile.targetRole} onChange={(event) => update("targetRole", event.target.value)} placeholder="Role you are looking for" /></label>
							<div className="workspace-field workspace-field-wide">
								<span>Target countries</span>
								<CountryPicker selected={profile.targetCountries} onChange={(codes) => onChange({ ...profile, targetCountries: codes, targetCountry: codes[0] ? countryName(codes[0]) : "" })} label="Search target countries" />
								<small className="workspace-field-hint">Select as many of the 249 supported countries and territories as you need.</small>
							</div>
							<label className="workspace-field-wide">Industries of interest
								<select multiple value={profile.industries} onChange={(event) => update("industries", Array.from(event.currentTarget.selectedOptions, (option) => option.value))} size={4}>
									{industries.map((industry) => <option key={industry} value={industry}>{industry}</option>)}
								</select>
								<small className="workspace-field-hint">Use Ctrl or Command to select more than one.</small>
							</label>
							<label>Years of experience<input type="number" min="0" max="80" step="0.5" value={profile.years} onChange={(event) => update("years", event.target.value)} placeholder="e.g. 8" /></label>
							<label>Salary expectation<input value={profile.salaryExpectation} onChange={(event) => update("salaryExpectation", event.target.value)} placeholder="e.g. AUD 85,000" /></label>
							<label className="workspace-field-wide">Qualifications<input value={profile.qualifications.join(", ")} onChange={(event) => update("qualifications", event.target.value.split(",").map((item) => item.trim()).filter(Boolean))} placeholder="Separate qualifications with commas" /></label>
							<label className="workspace-field-wide">Experience summary<textarea rows={4} value={profile.summary} onChange={(event) => update("summary", event.target.value)} placeholder="Write a concise summary using only accurate, verifiable details." /></label>
							<div className="workspace-check-grid workspace-field-wide">
								<label className="workspace-checkbox"><input type="checkbox" checked={profile.remoteInterviewPreferred} onChange={(event) => update("remoteInterviewPreferred", event.target.checked)} /> Prefer an initial remote interview</label>
								<label className="workspace-checkbox"><input type="checkbox" checked={profile.visaSponsorshipRequired} onChange={(event) => update("visaSponsorshipRequired", event.target.checked)} /> I need visa support</label>
							</div>
						</div>
					</section>

					<section className="workspace-form-section resume-section">
						<div className="workspace-form-section-head">
							<div><b>Candidate CVs</b><small>Attach one or more PDF/DOCX files (maximum 10 MB each).</small></div>
							<span className="workspace-private-tag"><LockKeyhole size={12} /> {cloudAccount ? "Private account storage" : "This device only"}</span>
						</div>
						<div className="resume-upload-row">
							<div className="resume-upload-icon"><UploadCloud size={18} /></div>
							<div><b>{uploading ? "Saving your CV…" : "Add a reviewed CV"}</b><small>{cloudAccount ? "Stored in your private Supabase account." : "Stored in this browser’s private IndexedDB vault; it is not uploaded."}</small></div>
							<button className="workspace-secondary-button" type="button" onClick={() => fileInput.current?.click()} disabled={uploading}><UploadCloud size={15} /> Choose file</button>
							<input ref={fileInput} className="workspace-hidden-input" type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={handleFile} />
						</div>
						{resumes.length > 0 ? (
							<div className="resume-list">
								{resumes.map((resume) => (
									<div className={`resume-item ${resume.isBase ? "resume-item-base" : ""}`} key={resume.id}>
										<span className="resume-file-icon"><FileText size={17} /></span>
										<div className="resume-file-info"><b>{resume.label}</b><small>{(resume.fileSizeBytes / 1024 / 1024).toFixed(2)} MB · {resume.storage === "account" ? "Account" : "Device"}</small></div>
										{resume.isBase ? <span className="resume-base-label"><Star size={12} fill="currentColor" /> Default CV</span> : <button type="button" className="resume-action" onClick={() => onSetBase(resume)}>Set default</button>}
										<button type="button" className="resume-action" aria-label={`Download ${resume.label}`} onClick={() => onDownloadResume(resume)}><Download size={14} /></button>
										<button type="button" className="resume-action resume-remove" aria-label={`Delete ${resume.label}`} onClick={() => onDeleteResume(resume)}><Trash2 size={14} /></button>
									</div>
								))}
							</div>
						) : (
							<div className="resume-empty">No CV attached yet. Add one once and it will be available when preparing future applications.</div>
						)}
					</section>
				</div>

				<footer className="workspace-dialog-foot">
					<p><LockKeyhole size={14} /> {cloudAccount ? "Private to your signed-in account." : "Saved in this browser. Sign in to sync across devices."}</p>
					<div>
						<button className="workspace-quiet-button" type="button" onClick={onClose}>Cancel</button>
						<button className="workspace-primary-button" type="button" onClick={onSave} disabled={saving}>{saving ? "Saving…" : "Save profile"} {!saving && <Check size={15} />}</button>
					</div>
				</footer>
			</section>
		</div>
	);
}
