"use client";

import { useMemo, useRef, useState, type ChangeEvent } from "react";
import {
	ArrowUpRight,
	BriefcaseBusiness,
	Building2,
	CheckCircle2,
	Download,
	ExternalLink,
	Globe2,
	Mail,
	MapPin,
	Pencil,
	Phone,
	Plus,
	Search,
	Send,
	ShieldCheck,
	Trash2,
	UploadCloud,
} from "lucide-react";
import { countries, countryName } from "../lib/countries";
import { employerCsvTemplate, parseEmployerCsv } from "../lib/employer-csv";
import { industries } from "../lib/industries";
import type { Employer } from "../lib/workspace-types";

type EmployerDirectoryProps = {
	companies: Employer[];
	accountConnected: boolean;
	emailServiceReady: boolean;
	onAdd: () => void;
	onEdit: (employer: Employer) => void;
	onDelete: (employer: Employer) => void;
	onCompose: (companies: Employer[]) => void;
	onImport: (employers: Employer[]) => Promise<void>;
};

function isHttpUrl(value: string) {
	try {
		const url = new URL(value);
		return url.protocol === "https:" || url.protocol === "http:";
	} catch {
		return false;
	}
}

function isRecent(value: string | null | undefined, days: number) {
	return Boolean(value && Date.parse(value) > Date.now() - days * 86400000);
}

export function canEmailEmployer(employer: Employer) {
	const contactFresh = employer.contactVerified && isRecent(employer.contactVerifiedAt, 90);
	const jobFresh = employer.jobVerified && isRecent(employer.jobVerifiedAt, 7);
	return Boolean(
		employer.jobStatus === "open" &&
		employer.roleTitle.trim() &&
		employer.contactEmail.trim() &&
		contactFresh &&
		isHttpUrl(employer.contactSourceUrl) &&
		jobFresh &&
		isHttpUrl(employer.jobUrl) &&
		(!employer.jobClosesAt || Date.parse(employer.jobClosesAt) > Date.now()),
	);
}

function statusText(employer: Employer) {
	if (employer.jobStatus === "closed") return "Closed";
	if (canEmailEmployer(employer)) return "Open · checked";
	if (employer.jobStatus === "open") return "Recheck required";
	return "Research lead";
}

export default function EmployerDirectory({
	companies,
	accountConnected,
	emailServiceReady,
	onAdd,
	onEdit,
	onDelete,
	onCompose,
	onImport,
}: EmployerDirectoryProps) {
	const [query, setQuery] = useState("");
	const [countryFilter, setCountryFilter] = useState("all");
	const [industryFilter, setIndustryFilter] = useState("all");
	const [statusFilter, setStatusFilter] = useState("all");
	const [selectedIds, setSelectedIds] = useState<string[]>([]);
	const [importMessage, setImportMessage] = useState("");
	const importInput = useRef<HTMLInputElement>(null);
	const filtered = useMemo(() => {
		const term = query.trim().toLocaleLowerCase();
		return companies.filter((company) => {
			const matchesText = !term || [company.name, company.industry, company.roleTitle, company.contactEmail, company.city, company.region, company.address].join(" ").toLocaleLowerCase().includes(term);
			const matchesCountry = countryFilter === "all" || company.countryCode === countryFilter;
			const matchesIndustry = industryFilter === "all" || company.industry === industryFilter;
			const matchesStatus = statusFilter === "all" || (statusFilter === "ready" ? canEmailEmployer(company) : company.jobStatus === statusFilter);
			return matchesText && matchesCountry && matchesIndustry && matchesStatus;
		});
	}, [companies, query, countryFilter, industryFilter, statusFilter]);
	const readyCount = companies.filter(canEmailEmployer).length;
	const selected = companies.filter((company) => selectedIds.includes(company.id) && canEmailEmployer(company));

	function downloadTemplate() {
		const url = URL.createObjectURL(new Blob([employerCsvTemplate], { type: "text/csv;charset=utf-8" }));
		const link = document.createElement("a");
		link.href = url;
		link.download = "pathway-company-import-template.csv";
		link.click();
		URL.revokeObjectURL(url);
	}

	async function importFile(event: ChangeEvent<HTMLInputElement>) {
		const file = event.target.files?.[0];
		if (!file) return;
		setImportMessage("");
		try {
			const parsed = parseEmployerCsv(await file.text());
			await onImport(parsed.records);
			setImportMessage(parsed.errors.length ? `${parsed.records.length} company records imported; ${parsed.errors.length} invalid row${parsed.errors.length === 1 ? "" : "s"} skipped. ${parsed.errors.slice(0, 2).join(" ")}` : `${parsed.records.length} company record${parsed.records.length === 1 ? "" : "s"} imported.`);
		} catch (error) {
			setImportMessage(error instanceof Error ? error.message : "Could not import this CSV file.");
		}
		event.target.value = "";
	}

	function toggleSelected(company: Employer) {
		if (!canEmailEmployer(company)) return;
		setSelectedIds((current) => {
			if (current.includes(company.id)) return current.filter((id) => id !== company.id);
			if (current.length >= 10) return current;
			return [...current, company.id];
		});
	}

	function selectVisibleReady() {
		const eligible = filtered.filter(canEmailEmployer).slice(0, 10);
		setSelectedIds(eligible.map((company) => company.id));
	}

	return (
		<section className="workspace-directory" id="companies" aria-labelledby="company-directory-title">
			<div className="workspace-section-heading">
				<div>
					<div className="workspace-eyebrow"><span className="workspace-eyebrow-dot" /> COMPANY & ROLE DIRECTORY</div>
					<h2 id="company-directory-title">Your opportunities, in one place.</h2>
					<p>Keep company addresses, public recruitment contacts, live role links and country/industry details together.</p>
				</div>
				<div className="directory-heading-actions">
					<button className="workspace-quiet-button" type="button" onClick={downloadTemplate}><Download size={14} /> CSV template</button>
					<button className="workspace-secondary-button" type="button" onClick={() => importInput.current?.click()}><UploadCloud size={14} /> Import CSV</button>
					<button className="workspace-primary-button" type="button" onClick={onAdd}><Plus size={16} /> Add company</button>
					<input ref={importInput} className="workspace-hidden-input" type="file" accept=".csv,text/csv" onChange={(event) => void importFile(event)} />
				</div>
			</div>
			{importMessage && <div className="workspace-import-message" role="status">{importMessage}</div>}

			<div className="directory-summary-row">
				<div><Building2 size={16} /><b>{companies.length}</b><span>companies saved</span></div>
				<div><CheckCircle2 size={16} /><b>{readyCount}</b><span>open roles meet outreach checks</span></div>
				<div><Globe2 size={16} /><b>{countries.length}</b><span>countries & territories available</span></div>
				<span className={`directory-storage-badge ${accountConnected ? "is-account" : ""}`}><ShieldCheck size={13} /> {accountConnected ? "Synced to account" : "Saved on this device"}</span>
			</div>

			<div className="directory-callout">
				<ShieldCheck size={16} />
				<p><b>Human-verified, not scraped.</b> Company contacts and vacancy details come from records you add. We don’t invent company data, harvest personal details or claim a role is open without your recent check.</p>
			</div>

			<div className="directory-controls">
				<label className="directory-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search companies, roles or contacts" aria-label="Search companies" /></label>
				<label className="directory-filter"><span>Country</span><select value={countryFilter} onChange={(event) => setCountryFilter(event.target.value)}><option value="all">All countries</option>{countries.map((country) => <option key={country.code} value={country.code}>{country.name}</option>)}</select></label>
				<label className="directory-filter"><span>Industry</span><select value={industryFilter} onChange={(event) => setIndustryFilter(event.target.value)}><option value="all">All industries</option>{industries.map((industry) => <option key={industry} value={industry}>{industry}</option>)}</select></label>
				<label className="directory-filter"><span>Role status</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="all">All statuses</option><option value="ready">Ready to email</option><option value="research">Research lead</option><option value="open">Marked open</option><option value="closed">Closed</option></select></label>
			</div>

			{companies.length > 0 && (
				<div className="batch-toolbar">
					<div><b>{selected.length}</b> of {Math.min(10, readyCount)} eligible recipient{readyCount === 1 ? "" : "s"} selected <small>Each recipient gets an individual message; no shared CC/BCC.</small></div>
					<div>
						<button className="workspace-quiet-button" type="button" onClick={selectVisibleReady} disabled={!filtered.some(canEmailEmployer)}>Select visible (up to 10)</button>
						<button className="workspace-quiet-button" type="button" onClick={() => setSelectedIds([])} disabled={selectedIds.length === 0}>Clear</button>
						<button className="workspace-primary-button" type="button" onClick={() => onCompose(selected)} disabled={selected.length === 0}><Send size={15} /> Prepare batch</button>
					</div>
				</div>
			)}

			{filtered.length === 0 ? (
				<div className="workspace-empty-state">
					<div className="workspace-empty-icon"><Building2 size={22} /></div>
					<h3>{companies.length === 0 ? "Build your company directory." : "No companies match those filters."}</h3>
					<p>{companies.length === 0 ? "Add a company or role with its country, industry, address and official recruitment contact. This becomes reusable for future applications." : "Try another search or clear one of the filters."}</p>
					{companies.length === 0 && <button className="workspace-primary-button" type="button" onClick={onAdd}><Plus size={15} /> Add your first company</button>}
				</div>
			) : (
				<div className="employer-card-grid">
					{filtered.map((company) => {
						const eligible = canEmailEmployer(company);
						const checked = selectedIds.includes(company.id);
						const atLimit = selectedIds.length >= 10 && !checked;
						const location = [company.city, company.region, company.postalCode].filter(Boolean).join(", ");
						const sentTitle = company.roleTitle || "No role entered";
						return (
							<article className="employer-card" key={company.id}>
								<div className="employer-card-top">
									<label className="batch-check" title={eligible ? "Select for a personalized batch" : "Open role and contact evidence are required for outreach"}>
										<input type="checkbox" checked={checked} disabled={!eligible || atLimit} onChange={() => toggleSelected(company)} aria-label={`Select ${company.name} for batch email`} />
									</label>
									<div className="employer-card-mark"><Building2 size={18} /></div>
									<span className={`employer-status employer-status-${eligible ? "ready" : company.jobStatus}`}>{statusText(company)}</span>
								</div>
								<h3>{company.name}</h3>
								<div className="employer-industry-line"><span>{company.industry}</span><i />{countryName(company.countryCode)}</div>
								<div className="employer-role-block">
									<div className="employer-role-icon"><BriefcaseBusiness size={15} /></div>
									<div><b>{sentTitle}</b><small>{company.jobStatus === "open" ? (company.jobClosesAt ? `Closing ${new Date(company.jobClosesAt).toLocaleDateString()}` : "No closing date listed") : "Availability not confirmed"}</small></div>
								</div>
								<div className="employer-details-list">
									{location && <div><MapPin size={13} /><span>{[company.address, location].filter(Boolean).join(" · ")}</span></div>}
									{company.contactEmail && <div><Mail size={13} /><a href={`mailto:${company.contactEmail}`}>{company.contactEmail}</a></div>}
									{company.contactPhone && <div><Phone size={13} /><a href={`tel:${company.contactPhone}`}>{company.contactPhone}</a></div>}
									{company.contactSourceUrl && isHttpUrl(company.contactSourceUrl) && <div><ShieldCheck size={13} /><a href={company.contactSourceUrl} target="_blank" rel="noreferrer">Contact source <ArrowUpRight size={11} /></a></div>}
								</div>
								<div className="employer-card-links">
									{company.jobUrl && isHttpUrl(company.jobUrl) && <a href={company.jobUrl} target="_blank" rel="noreferrer"><ExternalLink size={13} /> Job listing</a>}
									{company.careersUrl && isHttpUrl(company.careersUrl) && <a href={company.careersUrl} target="_blank" rel="noreferrer"><ExternalLink size={13} /> Careers</a>}
								</div>
								<div className="employer-card-footer">
									{eligible ? (
										<button className="employer-send-button" type="button" onClick={() => onCompose([company])} disabled={!accountConnected || !emailServiceReady} title={!accountConnected ? "Sign in to send securely" : !emailServiceReady ? "Email delivery is not configured" : "Prepare individual email"}><Mail size={14} /> {accountConnected && emailServiceReady ? "Email individually" : "Sending setup required"}</button>
									) : <span className="employer-requirement">{!company.contactEmail ? "Add a public work email" : company.jobStatus !== "open" ? "Confirm a live role" : !company.contactVerified ? "Verify work contact" : "Refresh role check"}</span>}
									<div className="employer-edit-actions">
										<button type="button" aria-label={`Edit ${company.name}`} title="Edit company" onClick={() => onEdit(company)}><Pencil size={14} /></button>
										<button type="button" aria-label={`Delete ${company.name}`} title="Delete company" onClick={() => onDelete(company)}><Trash2 size={14} /></button>
									</div>
								</div>
							</article>
						);
					})}
				</div>
			)}
			<div className="workspace-directory-foot"><span><ShieldCheck size={13} /> Role must be confirmed open within 7 days and public contact checked within 90 days to send.</span><span>{filtered.length} of {companies.length} companies</span></div>
			{companies.length > 0 && !emailServiceReady && <div className="workspace-config-note" role="status"><ShieldCheck size={15} />Email sending requires server setup: Supabase sign-in and Resend sender credentials.</div>}
		</section>
	);
}
