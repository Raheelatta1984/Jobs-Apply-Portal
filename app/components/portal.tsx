"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
	ArrowRight,
	ArrowUpRight,
	BadgeCheck,
	Bell,
	BookOpen,
	Bot,
	BriefcaseBusiness,
	Building2,
	Check,
	CheckCircle2,
	ChevronDown,
	ChevronRight,
	CircleHelp,
	ClipboardCheck,
	Command,
	Cpu,
	Download,
	FileText,
	Globe2,
	GraduationCap,
	Heart,
	LayoutDashboard,
	Link2,
	MapPin,
	Menu,
	MessageSquareText,
	Palette,
	Play,
	Radio,
	Search,
	Send,
	ShieldCheck,
	SlidersHorizontal,
	Sparkles,
	Target,
	UploadCloud,
	Workflow,
	X,
} from "lucide-react";
import { directoryClient } from "../lib/supabase";
import { schools } from "../lib/schools";
import CommandPalette, { type CommandAction } from "./command-palette";
import { useTheme } from "./theme-provider";
import ThemeSwitcher from "./theme-switcher";

type Lead = (typeof schools)[number];
type DirectoryEntry = {
	id: string;
	name: string;
	country_code: string;
	region: string | null;
	city: string | null;
	employer_type: string | null;
	verification_status: string;
};
type Profile = {
	name: string;
	currentRole: string;
	targetRole: string;
	country: string;
	targetCountry: string;
	years: string;
	salaryExpectation: string;
	remoteInterviewPreferred: boolean;
	visaSponsorshipRequired: boolean;
	summary: string;
};
const initialProfile: Profile = {
	name: "",
	currentRole: "Primary teacher",
	targetRole: "Primary teacher",
	country: "Pakistan",
	targetCountry: "New Zealand",
	years: "",
	salaryExpectation: "",
	remoteInterviewPreferred: true,
	visaSponsorshipRequired: true,
	summary: "",
};
const tabs = ["All leads", "Green flags", "Saved", "Applied"] as const;
type Tab = (typeof tabs)[number];

function careerSearch(name: string) {
	return `https://www.google.com/search?q=${encodeURIComponent(`${name} official careers teaching vacancies New Zealand`)}`;
}
function linkedinSearch(name: string) {
	return `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(`${name} teacher`)}`;
}
function normalizeEmployerName(name: string) {
	return name
		.normalize("NFKD")
		.replace(/\p{Diacritic}/gu, "")
		.replace(/[’']/g, "")
		.toLocaleLowerCase()
		.replace(/[^a-z0-9]+/g, " ")
		.trim();
}

function makeDraft(profile: Profile, employer: Lead, role: string) {
	const name = profile.name.trim() || "[Your name]";
	const current = profile.currentRole.trim() || "[Current role]";
	const years = profile.years.trim() ? `${profile.years.trim()} years of ` : "";
	const destination = profile.targetCountry.trim() || "the destination country";
	const summary =
		profile.summary.trim() ||
		"[Add a short summary based on your verified experience before using this draft.]";
	const compensationQuestion = profile.salaryExpectation.trim()
		? `\n\nCould you please share the salary range for this role? My target compensation is ${profile.salaryExpectation.trim()}, subject to the role scope and local pay framework.`
		: "";
	const interviewQuestion = profile.remoteInterviewPreferred
		? "\n\nAs I am currently based overseas, could you let me know whether an initial interview can be held remotely?"
		: "";
	const visaQuestion = profile.visaSponsorshipRequired
		? " I would also appreciate guidance on whether the role is open to international applicants and whether visa support is available. I understand eligibility must be confirmed for the specific role and employer."
		: " I would appreciate guidance on the role’s teacher-registration and work-eligibility requirements.";
	return `Subject: Application enquiry — ${role} | ${name}\n\nDear Hiring Team at ${employer.name},\n\nI am writing to enquire about current or upcoming ${role.toLowerCase()} opportunities at ${employer.name} in ${employer.location}, ${destination}. I am currently a ${current} based in ${profile.country || "[your country]"}, with ${years}experience in education.\n\n${summary}\n\nI would welcome the opportunity to discuss how my background may align with your school's needs. I am happy to provide my CV, references and qualification details.${visaQuestion} I would also be grateful for information about the teacher-registration requirements.${compensationQuestion}${interviewQuestion}\n\nThank you for your time. I look forward to hearing from you.\n\nKind regards,\n${name}\n[Email] · [Phone] · [LinkedIn]`;
}

export default function Portal() {
	const [query, setQuery] = useState("");
	const [regionFilter, setRegionFilter] = useState("All regions");
	const [showFilters, setShowFilters] = useState(false);
	const [activeTab, setActiveTab] = useState<Tab>("All leads");
	const [saved, setSaved] = useState<string[]>([]);
	const [applied, setApplied] = useState<string[]>([]);
	const [profile, setProfile] = useState<Profile>(initialProfile);
	const [directoryRecords, setDirectoryRecords] = useState<
		DirectoryEntry[] | null
	>(null);
	const [directoryStatus, setDirectoryStatus] = useState<
		"local" | "connected" | "unavailable"
	>("local");
	const [profileOpen, setProfileOpen] = useState(false);
	const [draftLead, setDraftLead] = useState<Lead | null>(null);
	const [draftText, setDraftText] = useState("");
	const [role, setRole] = useState("Primary teacher");
	const [mobileNav, setMobileNav] = useState(false);
	const [notice, setNotice] = useState("");
	const [commandOpen, setCommandOpen] = useState(false);
	const searchInputRef = useRef<HTMLInputElement>(null);
	const { themeMeta, cycleTheme } = useTheme();

	useEffect(() => {
		// Load browser-only demo state after hydration to avoid a server/client markup mismatch.
		let savedIds: string[] = [];
		let appliedIds: string[] = [];
		try {
			savedIds = JSON.parse(localStorage.getItem("pathway-saved") || "[]");
			appliedIds = JSON.parse(localStorage.getItem("pathway-applied") || "[]");
		} catch {
			/* Ignore malformed local-only demo state. */
		}
		setSaved(savedIds);
		setApplied(appliedIds);
	}, []);

	useEffect(() => {
		if (!directoryClient) return;
		let active = true;
		void (async () => {
			try {
				const { data, error } = await directoryClient.rpc(
					"read_research_employers",
				);
				if (!active) return;
				if (error) {
					setDirectoryStatus("unavailable");
					return;
				}
				setDirectoryRecords((data ?? []) as DirectoryEntry[]);
				setDirectoryStatus("connected");
			} catch {
				if (active) setDirectoryStatus("unavailable");
			}
		})();
		return () => {
			active = false;
		};
	}, []);

	useEffect(() => {
		const onKeyDown = (event: KeyboardEvent) => {
			if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
				event.preventDefault();
				setCommandOpen((open) => !open);
			}
			if (event.key === "Escape") {
				setCommandOpen(false);
				setShowFilters(false);
				setMobileNav(false);
				setProfileOpen(false);
				setDraftLead(null);
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, []);

	const directoryCount = directoryRecords?.length ?? schools.length;
	const greenFlagCount =
		directoryRecords?.filter(
			(record) => record.verification_status === "green_flag",
		).length ?? 0;
	const draftIsGreenFlag =
		draftLead !== null &&
		(directoryRecords?.some(
			(record) =>
				normalizeEmployerName(record.name) ===
					normalizeEmployerName(draftLead.name) &&
				record.verification_status === "green_flag",
		) ??
			false);

	const visible = useMemo(() => {
		const term = query.trim().toLocaleLowerCase();
		return schools.filter((school) => {
			const directoryEntry = directoryRecords?.find(
				(record) =>
					normalizeEmployerName(record.name) ===
					normalizeEmployerName(school.name),
			);
			const includedInDirectory =
				directoryRecords === null || Boolean(directoryEntry);
			const supportsDestination =
				profile.targetCountry.trim().toLocaleLowerCase() === "new zealand";
			const matches =
				includedInDirectory &&
				supportsDestination &&
				(!term ||
					`${school.name} ${school.location} ${school.region} ${school.type}`
						.toLocaleLowerCase()
						.includes(term)) &&
				(regionFilter === "All regions" || school.region === regionFilter);
			if (activeTab === "Green flags")
				return matches && directoryEntry?.verification_status === "green_flag";
			if (activeTab === "Saved") return matches && saved.includes(school.id);
			if (activeTab === "Applied")
				return matches && applied.includes(school.id);
			return matches;
		});
	}, [
		query,
		regionFilter,
		activeTab,
		saved,
		applied,
		profile.targetCountry,
		directoryRecords,
	]);

	function setIds(key: "saved" | "applied", next: string[]) {
		if (key === "saved") setSaved(next);
		else setApplied(next);
		try {
			localStorage.setItem(`pathway-${key}`, JSON.stringify(next));
		} catch {
			/* Browser storage may be disabled. */
		}
	}
	function downloadDraft(lead: Lead, text = draftText) {
		const packet = [
			"PATHWAY APPLICATION PACKET — DRAFT; REVIEW BEFORE USE",
			`Employer: ${lead.name}`,
			`Location: ${lead.location}, ${lead.region}`,
			`Target role: ${role}`,
			`Destination: ${profile.targetCountry}`,
			"",
			"CV PROFILE SUMMARY — generated only from candidate-entered text; verify every claim",
			profile.summary.trim() ||
				"[Add a summary based only on your verified experience.]",
			`Current role: ${profile.currentRole || "[Add current role]"}`,
			`Experience: ${profile.years || "[Add years]"}`,
			"",
			"PERSONALISED EMAIL DRAFT",
			text,
			"",
			"CV attachment: attach your own reviewed CV. This demo does not upload or create a full CV file.",
			"",
			"Research status: employer lead only; current vacancy, contact, international eligibility and visa support are not verified.",
		].join("\\n");
		const blob = new Blob([packet], { type: "text/plain;charset=utf-8" });
		const url = URL.createObjectURL(blob);
		const anchor = document.createElement("a");
		anchor.href = url;
		anchor.download = `${lead.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-application-packet.txt`;
		anchor.click();
		URL.revokeObjectURL(url);
	}
	async function copyDraft() {
		try {
			await navigator.clipboard.writeText(draftText);
			setNotice(
				"Draft copied to clipboard. Review all details before sending.",
			);
		} catch {
			setNotice(
				"Clipboard access was unavailable. Use Download draft instead.",
			);
		}
		window.setTimeout(() => setNotice(""), 4000);
	}
	function notify(message: string) {
		setNotice(message);
		window.setTimeout(() => setNotice(""), 4000);
	}
	function goToLeads(tab: Tab) {
		setActiveTab(tab);
		window.setTimeout(
			() =>
				document
					.getElementById("leads")
					?.scrollIntoView({ behavior: "smooth", block: "start" }),
			0,
		);
	}
	function markApplied(lead: Lead) {
		if (!applied.includes(lead.id)) setIds("applied", [...applied, lead.id]);
		setDraftLead(null);
		notify("Marked as applied on this device. No email was sent.");
	}
	const commandActions: CommandAction[] = [
		{
			id: "discover",
			label: "Browse all research leads",
			detail: `${directoryCount} New Zealand school leads ready to explore`,
			keywords: "discover roles schools search opportunities",
			icon: Search,
			run: () => goToLeads("All leads"),
		},
		{
			id: "focus-search",
			label: "Focus opportunity search",
			detail: "Jump directly to the lead search field",
			keywords: "search input query find",
			icon: Command,
			run: () => {
				setActiveTab("All leads");
				window.setTimeout(() => searchInputRef.current?.focus(), 0);
			},
		},
		{
			id: "profile",
			label: "Complete candidate profile",
			detail: "Add experience to tailor application drafts",
			keywords: "profile cv experience qualifications",
			icon: FileText,
			run: () => setProfileOpen(true),
		},
		{
			id: "green-flags",
			label: "Open green flag checks",
			detail: `${greenFlagCount} leads currently pass every evidence gate`,
			keywords: "verify evidence vacancy visa contact",
			icon: BadgeCheck,
			run: () => goToLeads("Green flags"),
		},
		{
			id: "saved",
			label: "View saved leads",
			detail: `${saved.length} leads saved on this device`,
			keywords: "saved bookmarks shortlist",
			icon: Heart,
			run: () => goToLeads("Saved"),
		},
		{
			id: "tracker",
			label: "Open application tracker",
			detail: `${applied.length} applications manually tracked`,
			keywords: "applied tracker applications status",
			icon: Send,
			run: () => goToLeads("Applied"),
		},
		{
			id: "appearance",
			label: `Cycle appearance · ${themeMeta.name}`,
			detail: "Aurora, Daylight, Atelier and Terminal",
			keywords: "theme color dark light appearance terminal",
			icon: Palette,
			run: () => {
				cycleTheme();
				notify("Workspace appearance updated and saved to this browser.");
			},
		},
		{
			id: "verification",
			label: "Review verification standard",
			detail: "Live vacancy, visa, source and public-contact checks",
			keywords: "verify green flag evidence checklist",
			icon: ShieldCheck,
			run: () =>
				notify(
					"A green flag requires current vacancy, official source, international eligibility, visa support and contact evidence.",
				),
		},
		{
			id: "visa",
			label: "Open official visa guidance",
			detail: "Immigration New Zealand in a new tab",
			keywords: "visa immigration eligibility registration",
			icon: Globe2,
			run: () =>
				window.open(
					"https://www.immigration.govt.nz/",
					"_blank",
					"noopener,noreferrer",
				),
		},
		{
			id: "privacy",
			label: "Review privacy posture",
			detail: "Local profile, no uploads, no automatic outreach",
			keywords: "privacy local data security uploads",
			icon: Cpu,
			run: () =>
				notify(
					"Your profile stays in this browser in the demo. No CV uploads, emails or autonomous applications are sent.",
				),
		},
	];
	const pipelineSteps = [
		{
			icon: Search,
			label: "Discover",
			value: `${directoryCount} leads`,
			detail: "NZ directory indexed",
			complete: true,
		},
		{
			icon: ShieldCheck,
			label: "Verify",
			value: `${greenFlagCount} green flags`,
			detail: "Evidence gates active",
			complete: greenFlagCount > 0,
		},
		{
			icon: Sparkles,
			label: "Tailor",
			value: profile.summary.trim() ? "Profile ready" : "Add experience",
			detail: "Candidate-supplied context",
			complete: Boolean(profile.summary.trim()),
		},
		{
			icon: ClipboardCheck,
			label: "Human review",
			value: `${applied.length} tracked`,
			detail: "Approval before sending",
			complete: applied.length > 0,
		},
	];
	return (
		<main className="app-shell">
			<aside className={`sidebar ${mobileNav ? "sidebar-open" : ""}`}>
				<a className="brand" href="#home" aria-label="Pathway home">
					<span className="brand-mark">
						<ArrowUpRight size={20} />
					</span>
					<span>
						pathway<span className="brand-dot">.</span>
					</span>
				</a>
				<div className="workspace-chip">
					<span className="avatar avatar-teal">
						{profile.name.trim()
							? profile.name.trim().slice(0, 1).toUpperCase()
							: "G"}
					</span>
					<span>
						<b>{profile.name.trim() || "Guest workspace"}</b>
						<small>Personal workspace</small>
					</span>
					<ChevronDown size={15} />
				</div>
				<div className="side-label">WORKSPACE</div>
				<nav className="side-nav" aria-label="Main navigation">
					<button
						type="button"
						className="nav-item active"
						onClick={() => {
							setActiveTab("All leads");
							setMobileNav(false);
						}}
					>
						<LayoutDashboard size={17} />
						Overview
					</button>
					<button
						type="button"
						className="nav-item"
						onClick={() => {
							setActiveTab("All leads");
							setMobileNav(false);
						}}
					>
						<Search size={17} />
						Discover roles <span className="nav-count">{directoryCount}</span>
					</button>
					<button
						type="button"
						className="nav-item"
						onClick={() => {
							setActiveTab("Green flags");
							setMobileNav(false);
						}}
					>
						<BadgeCheck size={17} />
						Green flags{" "}
						<span className="nav-count count-green">{greenFlagCount}</span>
					</button>
					<button
						type="button"
						className="nav-item"
						onClick={() => {
							setActiveTab("Saved");
							setMobileNav(false);
						}}
					>
						<Heart size={17} />
						Saved
					</button>
					<button
						type="button"
						className="nav-item"
						onClick={() => {
							setActiveTab("Applied");
							setMobileNav(false);
						}}
					>
						<Send size={17} />
						Application tracker
					</button>
				</nav>
				<div className="side-label side-label-spaced">YOUR TOOLKIT</div>
				<nav className="side-nav" aria-label="Your toolkit">
					<button
						type="button"
						className="nav-item"
						onClick={() => setProfileOpen(true)}
					>
						<FileText size={17} />
						CV & profile
					</button>
					<button
						type="button"
						className="nav-item"
						onClick={() =>
							setNotice(
								"Visa notes are informational only. Always confirm eligibility with Immigration New Zealand.",
							)
						}
					>
						<Globe2 size={17} />
						Visa pathway guide
					</button>
				</nav>
				<div className="sidebar-bottom">
					<div className="help-card">
						<div className="help-icon">
							<ShieldCheck size={17} />
						</div>
						<b>Apply with confidence</b>
						<p>We never label a lead “green” until its evidence is checked.</p>
						<button
							type="button"
							onClick={() =>
								setNotice(
									"Green flag checklist: live vacancy, official source, employer and visa status checked, and current contact channel confirmed.",
								)
							}
						>
							How verification works <ArrowRight size={13} />
						</button>
					</div>
					<button
						type="button"
						className="nav-item help-link"
						onClick={() =>
							setNotice(
								"Your drafts stay in this browser in the demo. Do not upload sensitive documents until secure account storage is configured.",
							)
						}
					>
						<CircleHelp size={17} />
						Help & privacy
					</button>
					<div className="sidebar-foot">
						Built for thoughtful job searches <span>© 2026 Pathway</span>
					</div>
				</div>
			</aside>

			{mobileNav && (
				<button
					type="button"
					className="mobile-scrim"
					aria-label="Close navigation"
					onClick={() => setMobileNav(false)}
				/>
			)}

			<section className="main-column" id="home">
				<header className="topbar">
					<button
						type="button"
						className="mobile-menu icon-button"
						aria-label="Open navigation"
						onClick={() => setMobileNav(!mobileNav)}
					>
						<Menu size={19} />
					</button>
					<div className="breadcrumb">
						Workspace <ChevronRight size={14} /> <b>Opportunity hub</b>
					</div>
					<div className="top-actions">
						<span className="privacy-pill">
							<ShieldCheck size={14} /> Local-only profile
						</span>
						<ThemeSwitcher />
						<button
							type="button"
							className="command-trigger"
							aria-label="Open command palette"
							aria-keyshortcuts="Meta+K Control+K"
							onClick={() => setCommandOpen(true)}
						>
							<Command size={14} /> <span>Command</span> <kbd>⌘ K</kbd>
						</button>
						<button
							type="button"
							className="icon-button notification"
							aria-label="Notifications"
							onClick={() => setNotice("You’re all caught up.")}
						>
							<Bell size={17} />
							<i />
						</button>
						<button
							type="button"
							className="top-avatar"
							onClick={() => setProfileOpen(true)}
							aria-label="Edit profile"
						>
							{profile.name.trim()
								? profile.name.trim().slice(0, 1).toUpperCase()
								: "G"}
						</button>
					</div>
				</header>

				<div className="page-content">
					<section className="welcome-row">
						<div>
							<div className="eyebrow">
								<Sparkles size={13} /> YOUR NEXT CHAPTER, WITH A PLAN
							</div>
							<h1>
								Find your place
								<br className="mobile-break" /> in{" "}
								<span>{profile.targetCountry || "your next destination"}.</span>
							</h1>
							<p className="welcome-sub">
								A clearer way to find the right school, check the facts, and
								apply with confidence.
							</p>
						</div>
						<button
							type="button"
							className="profile-button"
							onClick={() => setProfileOpen(true)}
						>
							<span className="profile-progress">
								<span />
							</span>
							<span>
								<b>Complete your profile</b>
								<small>Make your matches more relevant</small>
							</span>
							<ArrowRight size={16} />
						</button>
					</section>

					<section className="agent-mission" aria-labelledby="agent-mission-title">
						<div className="agent-mission-copy">
							<div className="agent-kicker">
								<span className="agent-live-dot" aria-hidden="true" />
								<Workflow size={12} /> AGENTIC WORKSPACE
								<span className="agent-build">MISSION CONTROL v2.0</span>
								<span className="agent-theme-chip">{themeMeta.name} theme</span>
							</div>
							<h2 id="agent-mission-title">Your search, orchestrated.</h2>
							<p>
								Pathway turns a complex international job search into a transparent
								four-stage mission: discover leads, verify evidence, tailor a draft,
								and keep a human in the loop before anything is sent.
							</p>
							<div className="mission-actions">
								<button
									type="button"
									className="primary-button"
									onClick={() => setProfileOpen(true)}
								>
									<Play size={14} /> Start guided run <ArrowRight size={14} />
								</button>
								<button
									type="button"
									className="ghost-button"
									onClick={() => setCommandOpen(true)}
								>
									<Command size={14} /> Open command bar <kbd>⌘ K</kbd>
								</button>
							</div>
						</div>
						<div className="agent-orbit" aria-hidden="true">
							<span className="orbit-ring" />
							<span className="orbit-ring orbit-ring-secondary" />
							<span className="orbit-core">
								<Cpu size={30} />
							</span>
							<span className="orbit-node one">
								<i /> Discover
							</span>
							<span className="orbit-node two">
								<i /> Verify
							</span>
							<span className="orbit-node three">
								<i /> Human review
							</span>
							<span className="orbit-caption">
								<Radio size={10} /> plan only
							</span>
						</div>
						<div className="mission-metrics">
							{pipelineSteps.map((step, index) => {
								const Icon = step.icon;
								return (
								<div
									className={`pipeline-step ${step.complete ? "is-complete" : "is-active"}`}
									key={step.label}
									title={`Step ${index + 1}: ${step.value}`}
								>
										<span className="pipeline-icon">
											<Icon size={14} />
										</span>
										<span className="pipeline-copy">
											<b>{step.label}</b>
											<small>{step.detail}</small>
										</span>
										<span className="pipeline-index">{step.value}</span>
									</div>
								);
							})}
						</div>
					</section>

					<section className="search-panel" aria-label="Opportunity search">
						<div className="search-bar">
							<div className="search-input-wrap">
								<Search size={19} />
								<input
									ref={searchInputRef}
									aria-label="Search schools, locations or roles"
									value={query}
									onChange={(event) => setQuery(event.target.value)}
									placeholder="Search schools, locations, or roles"
								/>
								<kbd>⌘ K</kbd>
							</div>
							<button
								type="button"
								className="filter-button"
								aria-expanded={showFilters}
								onClick={() => setShowFilters(!showFilters)}
							>
								<SlidersHorizontal size={16} /> Filters{" "}
								<span className="filter-dot" />
							</button>
						</div>
						<div className="search-foot">
							<span>
								<MapPin size={13} /> {directoryCount} school leads <i /> Primary
								& secondary
							</span>
							<span
								className={`directory-status directory-${directoryStatus}`}
								role="status"
							>
								{directoryStatus === "connected"
									? "Supabase directory"
									: directoryStatus === "unavailable"
										? "Local data · API unavailable"
										: "Local sample data"}
							</span>
							<span className="search-country">
								<Globe2 size={13} />{" "}
								{profile.targetCountry || "Choose destination"}{" "}
								<ChevronDown size={13} />
							</span>
						</div>
						{showFilters && (
							<div className="filter-popover">
								<b>Filter by region</b>
								<div>
									{[
										"All regions",
										...Array.from(
											new Set(schools.map((school) => school.region)),
										),
									].map((region) => (
										<button
											type="button"
											key={region}
											className={
												regionFilter === region
													? "filter-option selected"
													: "filter-option"
											}
											onClick={() => {
												setRegionFilter(region);
												setShowFilters(false);
											}}
										>
											{region}
											{regionFilter === region && <Check size={12} />}
										</button>
									))}
								</div>
							</div>
						)}
					</section>

					<section className="stats-grid" aria-label="Search progress">
						<div className="stat-card">
							<div className="stat-top">
								<span>Curated leads</span>
								<span className="stat-icon icon-blue">
									<Building2 size={16} />
								</span>
							</div>
							<strong>{directoryCount}</strong>
							<small>Schools to explore</small>
							<div className="stat-bottom">
								<span className="stat-line">
									<i style={{ width: "72%" }} />
								</span>
								<span>NZ education</span>
							</div>
						</div>
						<div className="stat-card">
							<div className="stat-top">
								<span>Green flags</span>
								<span className="stat-icon icon-green">
									<BadgeCheck size={16} />
								</span>
							</div>
							<strong>{greenFlagCount}</strong>
							<small>Verified & ready to apply</small>
							<div className="stat-bottom">
								<span className="status-text">
									<span className="pulse-dot" />
									Verification needed
								</span>
							</div>
						</div>
						<div className="stat-card">
							<div className="stat-top">
								<span>Applications</span>
								<span className="stat-icon icon-violet">
									<ClipboardCheck size={16} />
								</span>
							</div>
							<strong>{applied.length.toString().padStart(2, "0")}</strong>
							<small>Tracked by you</small>
							<div className="stat-bottom">
								<span className="status-text">
									Manual tracking on this device
								</span>
							</div>
						</div>
						<div className="stat-card stat-card-visa">
							<div className="stat-top">
								<span>Visa pathway</span>
								<span className="stat-icon icon-amber">
									<Globe2 size={16} />
								</span>
							</div>
							<strong>Explore</strong>
							<small>Check role & employer eligibility</small>
							<div className="stat-bottom">
								<button
									type="button"
									onClick={() =>
										setNotice(
											"Visa support cannot be inferred from a job title. Check the specific employer and role against current Immigration New Zealand guidance.",
										)
									}
								>
									View checklist <ArrowRight size={13} />
								</button>
							</div>
						</div>
					</section>

					<section className="match-banner">
						<div className="banner-symbol">
							<Target size={21} />
						</div>
						<div className="banner-copy">
							<b>Good applications start with the right match.</b>
							<span>
								Tell us about your teaching experience to tailor your search and
								draft letters.
							</span>
						</div>
						<button type="button" onClick={() => setProfileOpen(true)}>
							Add your experience <ArrowRight size={15} />
						</button>
						<span className="banner-orb orb-one" />
						<span className="banner-orb orb-two" />
					</section>

					<section className="leads-section" id="leads">
						<div className="section-heading">
							<div>
								<div className="eyebrow eyebrow-muted">
									<span className="tiny-spark">✳</span> DISCOVER OPPORTUNITIES
								</div>
								<h2>
									{activeTab === "Green flags"
										? "Green flag companies"
										: activeTab === "Saved"
											? "Your saved leads"
											: activeTab === "Applied"
												? "Application tracker"
												: "Schools worth exploring"}{" "}
									<span className="heading-count">
										{activeTab === "All leads"
											? directoryCount
											: visible.length}
									</span>
								</h2>
							</div>
							<button
								type="button"
								className="sort-button"
								onClick={() =>
									setNotice(
										"Leads are currently shown in the order supplied. Add verified evidence to prioritise them.",
									)
								}
							>
								Recently added <ChevronDown size={14} />
							</button>
						</div>
						<div
							className="tabs-row"
							role="tablist"
							aria-label="Filter school leads"
						>
							{tabs.map((tab) => (
								<button
									type="button"
									key={tab}
									className={`tab ${activeTab === tab ? "tab-active" : ""}`}
									role="tab"
									aria-selected={activeTab === tab}
									onClick={() => setActiveTab(tab)}
								>
									{tab}
									{tab === "Green flags" && (
										<span className="tab-zero">{greenFlagCount}</span>
									)}
									{tab === "Saved" && saved.length > 0 && (
										<span className="tab-zero">{saved.length}</span>
									)}
									{tab === "Applied" && applied.length > 0 && (
										<span className="tab-zero">{applied.length}</span>
									)}
								</button>
							))}
						</div>
						{activeTab === "Green flags" && greenFlagCount === 0 ? (
							<div className="empty-state">
								<div className="empty-icon">
									<ShieldCheck size={23} />
								</div>
								<h3>No verified green flags yet</h3>
								<p>
									We haven’t confirmed a live vacancy, international
									eligibility, visa support and a current official contact for
									these leads. Nothing is marked ready until every check has a
									source.
								</p>
								<button
									type="button"
									className="text-link"
									onClick={() => setActiveTab("All leads")}
								>
									Browse research leads <ArrowRight size={14} />
								</button>
							</div>
						) : visible.length === 0 ? (
							<div className="empty-state compact-empty">
								<div className="empty-icon">
									<Search size={21} />
								</div>
								<h3>
									{activeTab === "Saved"
										? "Nothing saved just yet"
										: activeTab === "Applied"
											? "No applications tracked yet"
											: profile.targetCountry.trim().toLocaleLowerCase() !==
													"new zealand"
												? "This demo has New Zealand leads only"
												: "No matching schools found"}
								</h3>
								<p>
									{activeTab === "Saved"
										? "Save a school lead to keep it close."
										: activeTab === "Applied"
											? "Prepare and review an application, then mark it as applied to track it here."
											: profile.targetCountry.trim().toLocaleLowerCase() !==
													"new zealand"
												? "The sample directory is seeded with schools from New Zealand. A production directory needs verified records for each chosen country."
												: "Try another school name or location."}
								</p>
								<button
									type="button"
									className="text-link"
									onClick={() => {
										setActiveTab("All leads");
										setQuery("");
									}}
								>
									Show all leads <ArrowRight size={14} />
								</button>
							</div>
						) : (
							<div className="lead-list">
								{visible.map((school) => {
									const isGreenFlag = directoryRecords?.some(
										(record) =>
											normalizeEmployerName(record.name) ===
												normalizeEmployerName(school.name) &&
											record.verification_status === "green_flag",
									);
									return (
										<article className="lead-card" key={school.id}>
											<div className="school-logo" aria-hidden="true">
												{school.type === "Primary" ? (
													<BookOpen size={20} />
												) : (
													<GraduationCap size={20} />
												)}
											</div>
											<div className="lead-main">
												<div className="lead-title-line">
													<h3>{school.name}</h3>
													<span
														className={`research-badge ${isGreenFlag ? "verified-badge" : ""}`}
													>
														<span />
														{isGreenFlag ? "Green flag" : "Research lead"}
													</span>
												</div>
												<div className="lead-meta">
													<span>
														<MapPin size={13} />
														{school.location}, {school.region}
													</span>
													<i />
													<span>{school.type} school</span>
													<i />
													<span>New Zealand</span>
												</div>
												<div className="lead-tags">
													{school.tags.map((tag) => (
														<span key={tag}>{tag}</span>
													))}
													<span
														className={
															isGreenFlag ? "tag-open verified-tag" : "tag-open"
														}
													>
														{isGreenFlag
															? "Evidence current"
															: "Role not verified"}
													</span>
												</div>
												<div className="source-note">
													<ShieldCheck size={12} />
													{isGreenFlag
														? "Current job, visa and public-contact evidence checked"
														: "Employer lead only · confirm details from official sources"}
												</div>
											</div>
											<div className="lead-fit">
												<span>ROLE MATCH</span>
												<strong className="fit-pending">Pending</strong>
												<small className="fit-label">
													{isGreenFlag ? "Check role fit" : "No live role"}
												</small>
											</div>
											<div className="lead-actions">
												<button
													type="button"
													className={`save-button ${saved.includes(school.id) ? "is-saved" : ""}`}
													aria-label={
														saved.includes(school.id)
															? "Remove from saved"
															: "Save school"
													}
													onClick={() =>
														setIds(
															"saved",
															saved.includes(school.id)
																? saved.filter((id) => id !== school.id)
																: [...saved, school.id],
														)
													}
												>
													<Heart
														size={17}
														fill={
															saved.includes(school.id)
																? "currentColor"
																: "none"
														}
													/>
												</button>
												<button
													type="button"
													className="review-button"
													onClick={() => {
														setDraftLead(school);
														setDraftText(makeDraft(profile, school, role));
													}}
												>
													Review lead <ArrowRight size={14} />
												</button>
											</div>
										</article>
									);
								})}
							</div>
						)}
						<div className="list-foot">
							<span>
								Showing {visible.length} of {directoryCount} research leads
							</span>
							<span>
								<ShieldCheck size={13} /> Green flags require current vacancy,
								visa and public-contact evidence
							</span>
						</div>
					</section>

					<footer className="page-footer">
						<span>Made for a more considered job search.</span>
						<span>
							<a
								href="https://www.immigration.govt.nz/"
								target="_blank"
								rel="noreferrer"
							>
								Immigration NZ <ArrowUpRight size={11} />
							</a>
							<i /> Sources are checked before a green flag is awarded.
						</span>
					</footer>
				</div>
			</section>

			<aside className="right-rail">
				<div className="rail-heading">
					<div>
						<span className="eyebrow eyebrow-muted">YOUR NEXT STEPS</span>
						<h3>Search, meet, apply.</h3>
					</div>
					<button
						type="button"
						className="icon-button"
						aria-label="More information"
						onClick={() =>
							setNotice(
								"Build your profile, verify a current vacancy, then prepare an application packet for manual review.",
							)
						}
					>
						<CircleHelp size={16} />
					</button>
				</div>
				<div className="agent-console">
					<div className="console-head">
						<span className="console-orb">
							<Bot size={18} />
						</span>
						<div>
							<span>PATHWAY COPILOT</span>
							<b>Plan ready · no auto-send</b>
						</div>
						<span className="console-status">Ready</span>
					</div>
					<div className="console-stream">
						<p>
							<span>01</span> Directory indexed <em>{directoryCount} leads</em>
						</p>
						<p>
							<span>02</span> Evidence gate <em>{greenFlagCount} passed</em>
						</p>
						<p>
							<span>03</span> Human approval <em>required</em>
						</p>
					</div>
					<button
						type="button"
						className="console-launch"
						onClick={() => setCommandOpen(true)}
					>
						<span>
							<Command size={14} /> Ask Pathway
						</span>
						<ArrowRight size={14} />
					</button>
					<small className="console-note">
						<ShieldCheck size={10} /> Prototype workflow · human approval required
					</small>
				</div>
				<div className="progress-card">
					<div className="progress-head">
						<span>SEARCH READINESS</span>
						<b>
							1 <small>/ 4</small>
						</b>
					</div>
					<div className="progress-track">
						<i />
					</div>
					<div className="step-row complete">
						<span className="step-check">
							<Check size={12} />
						</span>
						<div>
							<b>Choose your destination</b>
							<small>New Zealand selected</small>
						</div>
					</div>
					<div className="step-row">
						<span className="step-number">2</span>
						<div>
							<b>Build your profile</b>
							<small>Add experience & qualifications</small>
						</div>
						<button
							type="button"
							onClick={() => setProfileOpen(true)}
							aria-label="Complete your profile"
						>
							<ArrowRight size={14} />
						</button>
					</div>
					<div className="step-row">
						<span className="step-number">3</span>
						<div>
							<b>Verify a live opportunity</b>
							<small>Check employer, role & visa</small>
						</div>
					</div>
					<div className="step-row">
						<span className="step-number">4</span>
						<div>
							<b>Prepare an application</b>
							<small>Review your tailored draft</small>
						</div>
					</div>
				</div>
				<div className="rail-tip">
					<div className="tip-head">
						<span className="tip-icon">
							<Sparkles size={14} />
						</span>
						<span>PATHWAY TIP</span>
					</div>
					<h4>Ask the right questions.</h4>
					<p>
						Before sharing your CV, confirm the role is open to applicants from
						overseas and whether the employer can support your visa route.
					</p>
					<button
						type="button"
						onClick={() =>
							setNotice(
								"Checklist: ask if the role is currently open; whether overseas applicants are considered; which teacher registration is required; whether the employer is accredited for the applicable visa; and whether interviews can be remote.",
							)
						}
					>
						See the checklist <ArrowRight size={13} />
					</button>
				</div>
				<div className="rail-source">
					<div className="source-icon">
						<Link2 size={16} />
					</div>
					<div>
						<b>Check official sources</b>
						<p>
							We link you to the official careers search and public job
							listings. No LinkedIn scraping or guessed email addresses.
						</p>
					</div>
				</div>
				<div className="rail-visa">
					<div className="visa-badge">
						<Globe2 size={16} />
					</div>
					<div>
						<b>Visa & registration</b>
						<p>
							Role classification, teacher registration, pay and visa
							eligibility change. Always verify with the official authority.
						</p>
						<button
							type="button"
							onClick={() =>
								window.open(
									"https://www.immigration.govt.nz/",
									"_blank",
									"noopener,noreferrer",
								)
							}
						>
							Immigration NZ <ArrowUpRight size={12} />
						</button>
					</div>
				</div>
				<div className="rail-footer">
					<ShieldCheck size={13} /> Candidate profile stays local{" "}
					<span>No CV uploads in this demo</span>
				</div>
			</aside>

			{profileOpen && (
				<div className="modal-backdrop" role="presentation">
					<section
						className="modal profile-modal"
						role="dialog"
						aria-modal="true"
						aria-labelledby="profile-title"
					>
						<div className="modal-head">
							<div>
								<div className="eyebrow eyebrow-muted">YOUR PROFILE</div>
								<h2 id="profile-title">Make it personal.</h2>
								<p>
									Your information is only used to prepare drafts in this demo.
								</p>
							</div>
							<button
								type="button"
								className="icon-button"
								onClick={() => setProfileOpen(false)}
								aria-label="Close"
							>
								<X size={18} />
							</button>
						</div>
						<div className="form-grid">
							<label>
								Full name
								<input
									value={profile.name}
									onChange={(event) =>
										setProfile({ ...profile, name: event.target.value })
									}
									placeholder="e.g. Ayesha Khan"
								/>
							</label>
							<label>
								Current role
								<input
									value={profile.currentRole}
									onChange={(event) =>
										setProfile({ ...profile, currentRole: event.target.value })
									}
									placeholder="Primary teacher"
								/>
							</label>
							<label>
								Target role
								<input
									value={profile.targetRole}
									onChange={(event) => {
										setProfile({ ...profile, targetRole: event.target.value });
										setRole(event.target.value);
									}}
									placeholder="Primary teacher"
								/>
							</label>
							<label>
								Current country
								<input
									value={profile.country}
									onChange={(event) =>
										setProfile({ ...profile, country: event.target.value })
									}
									placeholder="Pakistan"
								/>
							</label>
							<label>
								Destination country
								<input
									value={profile.targetCountry}
									onChange={(event) =>
										setProfile({
											...profile,
											targetCountry: event.target.value,
										})
									}
									placeholder="New Zealand"
								/>
							</label>
							<label>
								Years of experience
								<input
									value={profile.years}
									onChange={(event) =>
										setProfile({ ...profile, years: event.target.value })
									}
									placeholder="e.g. 8"
									inputMode="numeric"
								/>
							</label>
							<label>
								Expected annual salary
								<input
									value={profile.salaryExpectation}
									onChange={(event) =>
										setProfile({
											...profile,
											salaryExpectation: event.target.value,
										})
									}
									placeholder="e.g. NZD 65,000"
								/>
							</label>
							<label className="check-field">
								<input
									type="checkbox"
									checked={profile.remoteInterviewPreferred}
									onChange={(event) =>
										setProfile({
											...profile,
											remoteInterviewPreferred: event.target.checked,
										})
									}
								/>
								Prefer a remote first interview
							</label>
							<label className="check-field">
								<input
									type="checkbox"
									checked={profile.visaSponsorshipRequired}
									onChange={(event) =>
										setProfile({
											...profile,
											visaSponsorshipRequired: event.target.checked,
										})
									}
								/>
								Visa support is required
							</label>
							<label className="wide-field">
								Experience summary
								<textarea
									rows={4}
									value={profile.summary}
									onChange={(event) =>
										setProfile({ ...profile, summary: event.target.value })
									}
									placeholder="Describe verified experience and skills. Avoid claims you cannot support."
								/>
							</label>
						</div>
						<div className="modal-foot">
							<span>
								<ShieldCheck size={14} /> Not saved to a server in this demo.
							</span>
							<button
								type="button"
								className="primary-button"
								onClick={() => {
									setRole(profile.targetRole || "Primary teacher");
									setProfileOpen(false);
								}}
							>
								Save profile <Check size={15} />
							</button>
						</div>
					</section>
				</div>
			)}

			{draftLead && (
				<div className="modal-backdrop" role="presentation">
					<section
						className="modal draft-modal"
						role="dialog"
						aria-modal="true"
						aria-labelledby="draft-title"
					>
						<div className="modal-head">
							<div>
								<div className="eyebrow eyebrow-muted">
									<FileText size={12} /> APPLICATION WORKSPACE
								</div>
								<h2 id="draft-title">Review this lead.</h2>
								<p>
									{draftLead.name} · {draftLead.location} ·{" "}
									{draftIsGreenFlag
										? "green-flag checks passed"
										: "vacancy not verified"}
								</p>
							</div>
							<button
								type="button"
								className="icon-button"
								onClick={() => setDraftLead(null)}
								aria-label="Close"
							>
								<X size={18} />
							</button>
						</div>
						<div
							className={
								draftIsGreenFlag
									? "verification-alert verified-alert"
									: "verification-alert"
							}
						>
							<ShieldCheck size={17} />
							<div>
								<b>
									{draftIsGreenFlag
										? "Current green-flag evidence passed."
										: "This is a research lead—not a confirmed opening."}
								</b>
								<span>
									{draftIsGreenFlag
										? "Open the school’s official listing and review role requirements, pay, registration and source details before sending personal documents."
										: "Check the school’s official vacancy page, current application instructions, teacher registration and visa eligibility before sending personal documents."}
								</span>
							</div>
						</div>
						<div className="draft-tools">
							<label>
								Role to enquire about
								<input
									value={role}
									onChange={(event) => {
										setRole(event.target.value);
										setDraftText(
											makeDraft(profile, draftLead, event.target.value),
										);
									}}
								/>
							</label>
							<a
								href={careerSearch(draftLead.name)}
								target="_blank"
								rel="noreferrer"
							>
								<Search size={14} /> Find official careers page{" "}
								<ArrowUpRight size={12} />
							</a>
							<a
								href={linkedinSearch(draftLead.name)}
								target="_blank"
								rel="noreferrer"
							>
								<BriefcaseBusiness size={14} /> Check LinkedIn jobs{" "}
								<ArrowUpRight size={12} />
							</a>
						</div>
						<label className="draft-label">
							Personalised enquiry draft{" "}
							<textarea
								className="draft-editor"
								value={draftText}
								onChange={(event) => setDraftText(event.target.value)}
								rows={14}
							/>
						</label>
						<div className="draft-note">
							<UploadCloud size={14} />
							<span>
								Attach your own reviewed CV when you send it. This workspace
								does not upload, store or email your resume.
							</span>
						</div>
						<div className="modal-foot draft-footer">
							<span>
								<ShieldCheck size={14} /> No email is sent automatically.
							</span>
							<div>
								<button
									type="button"
									className="secondary-button"
									onClick={copyDraft}
								>
									<MessageSquareText size={14} /> Copy text
								</button>
								<button
									type="button"
									className="secondary-button"
									onClick={() => downloadDraft(draftLead)}
								>
									<Download size={14} /> Download packet
								</button>
								<button
									type="button"
									className="primary-button"
									onClick={() => markApplied(draftLead)}
								>
									<Check size={15} /> Mark applied
								</button>
							</div>
						</div>
						<div className="draft-disclaimer">
							Marking as applied only updates your local tracker. It does not
							send an application.
						</div>
					</section>
				</div>
			)}

			{notice && (
				<div className="toast" role="status">
					<CheckCircle2 size={16} />
					{notice}
					<button
						type="button"
						onClick={() => setNotice("")}
						aria-label="Dismiss notification"
					>
						<X size={15} />
					</button>
				</div>
			)}

			<CommandPalette
				open={commandOpen}
				onClose={() => setCommandOpen(false)}
				actions={commandActions}
			/>
		</main>
	);
}
