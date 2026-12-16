"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import {
	ArrowRight,
	BriefcaseBusiness,
	Building2,
	CheckCircle2,
	ChevronRight,
	FileText,
	Globe2,
	LockKeyhole,
	LogIn,
	LogOut,
	Mail,
	Plus,
	ShieldCheck,
	Sparkles,
	UserRound,
} from "lucide-react";
import { useTheme } from "./theme-provider";
import ThemeSwitcher from "./theme-switcher";
import AccountDialog from "./account-dialog";
import EmployerDialog from "./employer-dialog";
import EmployerDirectory, { canEmailEmployer } from "./employer-directory";
import OutreachDialog from "./outreach-dialog";
import ProfileDialog from "./profile-dialog";
import { countryName } from "../lib/countries";
import {
	deleteLocalResume,
	getLocalResume,
	listLocalResumes,
	saveLocalResume,
	setLocalBaseResume,
} from "../lib/local-vault";
import { emptyEmployer, emptyProfile, type Employer, type Profile, type ResumeRecord } from "../lib/workspace-types";
import {
	mapEmployerFromDatabase,
	mapProfileFromDatabase,
	mapResumeFromDatabase,
	readLocalEmployers,
	readLocalProfile,
	writeLocalEmployers,
	writeLocalProfile,
} from "../lib/workspace-data";
import { supabaseClient, supabaseConfigured } from "../lib/supabase";

type Draft = { employerId: string; subject: string; text: string };
type OutreachHistory = {
	id: string;
	company_name: string;
	role_title: string;
	status: "pending" | "sent" | "failed";
	created_at: string;
	sent_at: string | null;
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_RESUME_BYTES = 10 * 1024 * 1024;

function isProfilePopulated(profile: Profile) {
	return Boolean(profile.name || profile.email || profile.currentRole || profile.summary || profile.phone);
}

function normalizeProfile(value: Profile | null): Profile {
	if (!value) return { ...emptyProfile, targetCountries: [...emptyProfile.targetCountries] };
	return {
		...emptyProfile,
		...value,
		targetCountries: Array.isArray(value.targetCountries) ? value.targetCountries : [...emptyProfile.targetCountries],
		industries: Array.isArray(value.industries) ? value.industries : [],
		qualifications: Array.isArray(value.qualifications) ? value.qualifications : [],
	};
}

function safeFilename(name: string) {
	return name.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(-100) || "candidate-cv";
}

function getFileMimeType(file: File) {
	const extension = file.name.split(".").pop()?.toLocaleLowerCase();
	if (extension === "pdf") return "application/pdf";
	if (extension === "docx") return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
	return "";
}

function mergeResumeRecords(accountResumes: ResumeRecord[], deviceResumes: ResumeRecord[]) {
	const hasAccountDefault = accountResumes.some((resume) => resume.isBase);
	return [...accountResumes, ...deviceResumes.map((resume) => ({ ...resume, isBase: hasAccountDefault ? false : resume.isBase }))];
}

function triggerDownload(file: Blob, filename: string) {
	const url = URL.createObjectURL(file);
	const link = document.createElement("a");
	link.href = url;
	link.download = filename;
	link.click();
	window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function WorkspacePortal() {
	const [profile, setProfile] = useState<Profile>(() => normalizeProfile(null));
	const [companies, setCompanies] = useState<Employer[]>([]);
	const [resumes, setResumes] = useState<ResumeRecord[]>([]);
	const [history, setHistory] = useState<OutreachHistory[]>([]);
	const [localReady, setLocalReady] = useState(false);
	const [authReady, setAuthReady] = useState(!supabaseConfigured);
	const [accountSyncing, setAccountSyncing] = useState(false);
	const [user, setUser] = useState<User | null>(null);
	const [accountDialog, setAccountDialog] = useState(false);
	const [accountBusy, setAccountBusy] = useState(false);
	const [accountMessage, setAccountMessage] = useState("");
	const [profileDialog, setProfileDialog] = useState(false);
	const [profileSaving, setProfileSaving] = useState(false);
	const [resumeUploading, setResumeUploading] = useState(false);
	const [employerDraft, setEmployerDraft] = useState<Employer | null>(null);
	const [employerSaving, setEmployerSaving] = useState(false);
	const [outreachCompanies, setOutreachCompanies] = useState<Employer[] | null>(null);
	const [outreachSending, setOutreachSending] = useState(false);
	const [emailServiceReady, setEmailServiceReady] = useState(false);
	const [notice, setNotice] = useState("");
	const previousUserId = useRef<string | null>(null);
	const suppressLocalWrite = useRef(false);
	const { themeMeta } = useTheme();

	const accountConnected = Boolean(user);
	const targetSummary = profile.targetCountries.length
		? profile.targetCountries.map(countryName).join(", ")
		: "Add target countries";
	const profileCompletion = useMemo(() => {
		const checks = [Boolean(profile.name), Boolean(profile.email), Boolean(profile.phone), Boolean(profile.currentRole), Boolean(profile.targetRole), profile.targetCountries.length > 0, profile.industries.length > 0, Boolean(profile.summary), resumes.length > 0];
		return Math.round((checks.filter(Boolean).length / checks.length) * 100);
	}, [profile, resumes.length]);
	const openRolesCount = useMemo(() => companies.filter(canEmailEmployer).length, [companies]);

	const notify = useCallback((message: string) => {
		setNotice(message);
		window.setTimeout(() => setNotice(""), 5000);
	}, []);

	useEffect(() => {
		let active = true;
		void (async () => {
			const localProfile = normalizeProfile(readLocalProfile());
			const localCompanies = readLocalEmployers();
			let deviceResumes: ResumeRecord[] = [];
			try {
				deviceResumes = await listLocalResumes();
			} catch {
				/* IndexedDB may be blocked by the browser or privacy settings. */
			}
			let localHistory: OutreachHistory[] = [];
			try {
				localHistory = JSON.parse(localStorage.getItem("pathway-outreach-v2") || "[]") as OutreachHistory[];
			} catch {
				localHistory = [];
			}
			if (!active) return;
			setProfile(localProfile);
			setCompanies(localCompanies);
			setResumes(deviceResumes);
			setHistory(localHistory);
			setLocalReady(true);
		})();
		return () => { active = false; };
	}, []);

	useEffect(() => {
		if (!supabaseClient) {
			setAuthReady(true);
			return;
		}
		let active = true;
		const { data: authListener } = supabaseClient.auth.onAuthStateChange((_event, session) => {
			if (!active) return;
			if (!session && previousUserId.current) suppressLocalWrite.current = true;
			setUser(session?.user ?? null);
			setAuthReady(true);
		});
		void supabaseClient.auth.getSession().then(({ data }) => {
			if (!active) return;
			setUser(data.session?.user ?? null);
			setAuthReady(true);
		});
		return () => {
			active = false;
			authListener.subscription.unsubscribe();
		};
	}, []);

	useEffect(() => {
		let active = true;
		void fetch("/api/outreach", { cache: "no-store" })
			.then(async (response) => response.ok ? response.json() as Promise<{ ready?: boolean }> : { ready: false })
			.then((result) => { if (active) setEmailServiceReady(result.ready === true); })
			.catch(() => { if (active) setEmailServiceReady(false); });
		return () => { active = false; };
	}, []);

	useEffect(() => {
		if (!localReady || !authReady) return;
		if (!user) {
			if (previousUserId.current) {
				suppressLocalWrite.current = true;
				previousUserId.current = null;
				setProfile(normalizeProfile(readLocalProfile()));
				setCompanies(readLocalEmployers());
				void listLocalResumes().then(setResumes).catch(() => setResumes([]));
				try { setHistory(JSON.parse(localStorage.getItem("pathway-outreach-v2") || "[]") as OutreachHistory[]); } catch { setHistory([]); }
				window.setTimeout(() => { suppressLocalWrite.current = false; }, 0);
			}
			return;
		}
		if (previousUserId.current === user.id || !supabaseClient) return;
		previousUserId.current = user.id;
		let active = true;
		const guestProfile = normalizeProfile(readLocalProfile());
		const guestCompanies = readLocalEmployers();
		setAccountSyncing(true);
		void (async () => {
			try {
				const profileResult = await supabaseClient.rpc("get_my_candidate_profile");
				if (profileResult.error) throw profileResult.error;
				if (profileResult.data && typeof profileResult.data === "object") {
					const remoteProfile = mapProfileFromDatabase(profileResult.data as Record<string, unknown>);
					if (remoteProfile && active) setProfile(remoteProfile);
				} else {
					const saveResult = await supabaseClient.rpc("save_my_candidate_profile", { p_profile: guestProfile });
					if (saveResult.error) throw saveResult.error;
					if (active) setProfile(normalizeProfile(mapProfileFromDatabase(saveResult.data as Record<string, unknown> | null) ?? guestProfile));
				}

				const employerResult = await supabaseClient.rpc("list_my_employers");
				if (employerResult.error) throw employerResult.error;
				const remoteCompanies = ((employerResult.data ?? []) as Record<string, unknown>[]).map(mapEmployerFromDatabase);
				if (remoteCompanies.length > 0) {
					if (active) setCompanies(remoteCompanies);
				} else if (guestCompanies.length > 0) {
					const migrated: Employer[] = [];
					for (const employer of guestCompanies) {
						const saved = await supabaseClient.rpc("save_my_employer", { p_id: employer.id, p_employer: employer });
						if (saved.error) throw saved.error;
						migrated.push(mapEmployerFromDatabase(saved.data as Record<string, unknown>));
					}
					if (active) setCompanies(migrated);
				} else if (active) setCompanies([]);

				const [resumeResult, historyResult, deviceResumes] = await Promise.all([
					supabaseClient.rpc("list_my_resumes"),
					supabaseClient.rpc("list_my_outreach_history"),
					listLocalResumes().catch(() => [] as ResumeRecord[]),
				]);
				if (resumeResult.error) throw resumeResult.error;
				if (historyResult.error) throw historyResult.error;
				const cloudResumes = ((resumeResult.data ?? []) as Record<string, unknown>[]).map(mapResumeFromDatabase);
				if (active) {
					setResumes(mergeResumeRecords(cloudResumes, deviceResumes));
					setHistory((historyResult.data ?? []) as OutreachHistory[]);
				}
			} catch (error) {
				if (active) notify(`Account sync failed: ${error instanceof Error ? error.message : "check the latest database migration and Supabase setup"}`);
			} finally {
				if (active) setAccountSyncing(false);
			}
		})();
		return () => { active = false; };
	}, [user, localReady, authReady, notify]);

	useEffect(() => {
		if (!localReady || !authReady || user || suppressLocalWrite.current) return;
		try { writeLocalProfile(profile); } catch { /* Browser storage may be disabled. */ }
	}, [profile, localReady, authReady, user]);

	useEffect(() => {
		if (!localReady || !authReady || user || suppressLocalWrite.current) return;
		try { writeLocalEmployers(companies); } catch { /* Browser storage may be disabled. */ }
	}, [companies, localReady, authReady, user]);

	async function submitAccount(email: string, password: string, mode: "signin" | "signup") {
		if (!supabaseClient) {
			setAccountMessage("Supabase URL and publishable key are not configured. This browser can still save profile data locally.");
			return;
		}
		setAccountBusy(true);
		setAccountMessage("");
		try {
			const response = mode === "signin"
				? await supabaseClient.auth.signInWithPassword({ email, password })
				: await supabaseClient.auth.signUp({
					email,
					password,
					options: { emailRedirectTo: window.location.origin },
				});
			if (response.error) throw response.error;
			if (mode === "signup" && !response.data.session) {
				setAccountMessage("Account created. Check your inbox for the Supabase confirmation email, then sign in.");
				return;
			}
			setAccountDialog(false);
			setAccountMessage("");
			notify(mode === "signup" ? "Account created. Your workspace is syncing securely." : "Signed in. Your profile and directory are syncing.");
		} catch (error) {
			setAccountMessage(error instanceof Error ? error.message : "Unable to authenticate. Check your account settings and try again.");
		} finally {
			setAccountBusy(false);
		}
	}

	async function signOut() {
		if (!supabaseClient) return;
		const { error } = await supabaseClient.auth.signOut();
		if (error) notify(`Could not sign out: ${error.message}`);
		else notify("You are signed out. Your account data was removed from this screen.");
	}

	async function saveProfile() {
		if (profile.email && !EMAIL_REGEX.test(profile.email.trim())) {
			notify("Please enter a valid email address before saving.");
			return;
		}
		if (profile.years && (Number(profile.years) < 0 || Number(profile.years) > 80)) {
			notify("Years of experience must be between 0 and 80.");
			return;
		}
		setProfileSaving(true);
		try {
			if (user && supabaseClient) {
				const { error } = await supabaseClient.rpc("save_my_candidate_profile", { p_profile: profile });
				if (error) throw error;
				notify("Profile saved to your private account. Future applications will be prefilled.");
			} else {
				writeLocalProfile(profile);
				notify("Profile saved on this device. It will prefill future applications in this browser.");
			}
			setProfileDialog(false);
		} catch (error) {
			notify(`Profile could not be synced: ${error instanceof Error ? error.message : "try again"}`);
		} finally {
			setProfileSaving(false);
		}
	}

	async function uploadResume(file: File) {
		const extension = file.name.split(".").pop()?.toLocaleLowerCase();
		const mimeType = getFileMimeType(file);
		const allowed = extension === "pdf" || extension === "docx";
		if (!allowed) { notify("CV upload accepts PDF or DOCX files only."); return; }
		if (file.size < 1 || file.size > MAX_RESUME_BYTES) { notify("CVs must be between 1 byte and 10 MB."); return; }
		setResumeUploading(true);
		try {
			if (user && supabaseClient) {
				const id = crypto.randomUUID();
				const path = `${user.id}/${id}/${safeFilename(file.name)}`;
				const upload = await supabaseClient.storage.from("resume-files").upload(path, file, { contentType: mimeType, upsert: false });
				if (upload.error) throw upload.error;
				const makeBase = !resumes.some((resume) => resume.isBase);
				const registered = await supabaseClient.rpc("register_my_resume", {
					p_id: id,
					p_label: file.name,
					p_storage_path: path,
					p_mime_type: mimeType,
					p_file_size_bytes: file.size,
					p_is_base: makeBase,
				});
				if (registered.error) {
					await supabaseClient.storage.from("resume-files").remove([path]);
					throw registered.error;
				}
				const row = Array.isArray(registered.data) ? registered.data[0] : registered.data;
				if (row && typeof row === "object") setResumes((current) => {
					const accountResumes = [mapResumeFromDatabase(row as Record<string, unknown>), ...current.filter((resume) => resume.storage === "account" && !(resume.isBase && makeBase))];
					return mergeResumeRecords(accountResumes, current.filter((resume) => resume.storage === "device"));
				});
				notify("CV uploaded to your private account. It will be available for future applications.");
			} else {
				const record = await saveLocalResume(new File([file], file.name, { type: mimeType }), !resumes.some((resume) => resume.storage === "device" && resume.isBase));
				const device = await listLocalResumes();
				setResumes((current) => [...current.filter((resume) => resume.storage === "account"), ...device]);
				notify(`${record.label} saved in this browser’s private file vault.`);
			}
		} catch (error) {
			notify(`CV could not be saved: ${error instanceof Error ? error.message : "check storage configuration"}`);
		} finally {
			setResumeUploading(false);
		}
	}

	async function setBaseResume(resume: ResumeRecord) {
		try {
			if (resume.storage === "account" && supabaseClient) {
				const { error } = await supabaseClient.rpc("set_my_base_resume", { p_id: resume.id });
				if (error) throw error;
				setResumes((current) => mergeResumeRecords(current.filter((item) => item.storage === "account").map((item) => ({ ...item, isBase: item.id === resume.id })), current.filter((item) => item.storage === "device")));
			} else {
				if (user && supabaseClient) {
					const { error } = await supabaseClient.rpc("set_my_base_resume", { p_id: null });
					if (error) throw error;
				}
				await setLocalBaseResume(resume.id);
				const device = await listLocalResumes();
				setResumes((current) => mergeResumeRecords(current.filter((item) => item.storage === "account").map((item) => ({ ...item, isBase: false })), device));
			}
				notify(`${resume.label} is now your default CV.`);
		} catch (error) { notify(`Could not update the default CV: ${error instanceof Error ? error.message : "try again"}`); }
	}

	async function deleteResume(resume: ResumeRecord) {
		if (!window.confirm(`Delete ${resume.label}? This cannot be undone.`)) return;
		try {
			if (resume.storage === "account" && supabaseClient) {
				if (!resume.storagePath) throw new Error("Resume storage path is missing.");
				const removed = await supabaseClient.storage.from("resume-files").remove([resume.storagePath]);
				if (removed.error) throw removed.error;
				const result = await supabaseClient.rpc("delete_my_resume", { p_id: resume.id });
				if (result.error) throw result.error;
				setResumes((current) => mergeResumeRecords(current.filter((item) => item.storage === "account" && item.id !== resume.id), current.filter((item) => item.storage === "device")));
			} else {
				await deleteLocalResume(resume.id);
				const device = await listLocalResumes();
				setResumes((current) => mergeResumeRecords(current.filter((item) => item.storage === "account"), device));
			}
			notify("CV deleted.");
		} catch (error) { notify(`CV could not be deleted: ${error instanceof Error ? error.message : "try again"}`); }
	}

	async function downloadResume(resume: ResumeRecord) {
		try {
			if (resume.storage === "account" && supabaseClient && resume.storagePath) {
				const { data, error } = await supabaseClient.storage.from("resume-files").download(resume.storagePath);
				if (error) throw error;
				triggerDownload(data, resume.label);
			} else {
				const file = await getLocalResume(resume.id);
				if (!file) throw new Error("This device no longer has the CV file. Upload it again from the original device.");
				triggerDownload(file, file.name);
			}
		} catch (error) { notify(`CV could not be downloaded: ${error instanceof Error ? error.message : "try again"}`); }
	}

	async function saveEmployer(employer: Employer) {
		if (!employer.countryCode || !employer.name.trim() || !employer.industry) {
			notify("Add a company name, country and industry.");
			return;
		}
		const closeDate = employer.jobClosesAt.trim();
		const savedEmployer: Employer = {
			...employer,
			name: employer.name.trim(),
			contactVerifiedAt: employer.contactVerified ? employer.contactVerifiedAt ?? new Date().toISOString() : null,
			jobVerifiedAt: employer.jobStatus === "open" && employer.jobVerified ? employer.jobVerifiedAt ?? new Date().toISOString() : null,
			jobClosesAt: /^\d{4}-\d{2}-\d{2}$/.test(closeDate) ? `${closeDate}T23:59:59.999Z` : closeDate,
		};
		setEmployerSaving(true);
		try {
			if (user && supabaseClient) {
				const { data, error } = await supabaseClient.rpc("save_my_employer", { p_id: savedEmployer.id, p_employer: savedEmployer });
				if (error) throw error;
				const mapped = mapEmployerFromDatabase(data as Record<string, unknown>);
				setCompanies((current) => [mapped, ...current.filter((item) => item.id !== mapped.id)]);
			} else {
				setCompanies((current) => [savedEmployer, ...current.filter((item) => item.id !== savedEmployer.id)]);
			}
			setEmployerDraft(null);
			notify("Company and role details saved for future applications.");
		} catch (error) { notify(`Company could not be saved: ${error instanceof Error ? error.message : "check the latest database migration"}`); }
		finally { setEmployerSaving(false); }
	}

	async function importEmployers(records: Employer[]) {
		const normalized = records.map((employer) => ({
			...employer,
			jobClosesAt: /^\d{4}-\d{2}-\d{2}$/.test(employer.jobClosesAt) ? `${employer.jobClosesAt}T23:59:59.999Z` : employer.jobClosesAt,
		}));
		if (user && supabaseClient) {
			const { data, error } = await supabaseClient.rpc("save_my_employers", { p_employers: normalized });
			if (error) throw error;
			const imported = (Array.isArray(data) ? data : []).map((record) => mapEmployerFromDatabase(record as Record<string, unknown>));
			setCompanies((current) => [...imported, ...current.filter((company) => !imported.some((item) => item.id === company.id))]);
		} else {
			setCompanies((current) => [...normalized, ...current.filter((company) => !normalized.some((item) => item.id === company.id))]);
		}
		notify(`${normalized.length} company record${normalized.length === 1 ? "" : "s"} imported.`);
	}

	async function deleteEmployer(employer: Employer) {
		if (!window.confirm(`Remove ${employer.name} from your company directory?`)) return;
		try {
			if (user && supabaseClient) {
				const { error } = await supabaseClient.rpc("delete_my_employer", { p_id: employer.id });
				if (error) throw error;
			}
			setCompanies((current) => current.filter((item) => item.id !== employer.id));
			notify(`${employer.name} removed from your directory.`);
		} catch (error) { notify(`Company could not be removed: ${error instanceof Error ? error.message : "try again"}`); }
	}

	async function sendOutreach(drafts: Draft[], resume: ResumeRecord | null) {
		if (!supabaseClient || !user) return "Sign in to your account before sending.";
		setOutreachSending(true);
		try {
			const { data: sessionData, error: sessionError } = await supabaseClient.auth.getSession();
			if (sessionError || !sessionData.session?.access_token) throw sessionError ?? new Error("Your sign-in session expired. Sign in again.");
			let attachment: { storagePath: string; label: string; mimeType: string; size: number } | null = null;
			if (resume) {
				let storagePath = resume.storagePath ?? "";
				if (resume.storage === "device") {
					const file = await getLocalResume(resume.id);
					if (!file) throw new Error("The selected CV file is missing from this device. Upload it again before sending.");
					const id = crypto.randomUUID();
					storagePath = `${user.id}/${id}/${safeFilename(file.name)}`;
					const uploaded = await supabaseClient.storage.from("resume-files").upload(storagePath, file, { contentType: resume.mimeType, upsert: false });
					if (uploaded.error) throw uploaded.error;
					const registered = await supabaseClient.rpc("register_my_resume", {
						p_id: id,
						p_label: resume.label,
						p_storage_path: storagePath,
						p_mime_type: resume.mimeType,
						p_file_size_bytes: resume.fileSizeBytes,
						p_is_base: false,
					});
					if (registered.error) {
						await supabaseClient.storage.from("resume-files").remove([storagePath]);
						throw registered.error;
					}
					const metadata = Array.isArray(registered.data) ? registered.data[0] : registered.data;
					if (metadata && typeof metadata === "object") setResumes((current) => mergeResumeRecords([mapResumeFromDatabase(metadata as Record<string, unknown>), ...current.filter((item) => item.storage === "account")], current.filter((item) => item.storage === "device")));
					notify("Your device-only CV was copied to private account storage for this email.");
				}
				if (!storagePath) throw new Error("The selected CV has no private account storage path.");
				attachment = { storagePath, label: resume.label, mimeType: resume.mimeType, size: resume.fileSizeBytes };
			}
			const response = await fetch("/api/outreach", {
				method: "POST",
				headers: {
					Authorization: `Bearer ${sessionData.session.access_token}`,
					"Content-Type": "application/json",
				},
				body: JSON.stringify({ recipients: drafts, replyTo: profile.email.trim(), attachment }),
			});
			const result = await response.json() as { error?: string; message?: string; sent?: number; failed?: number };
			if (!response.ok) throw new Error(result.error || "Email delivery failed. No message was sent.");
			const delivered = Number(result.sent ?? drafts.length);
			const failed = Number(result.failed ?? 0);
			const message = failed > 0
				? `${delivered} email${delivered === 1 ? "" : "s"} sent; ${failed} could not be delivered. Review your recent activity.`
				: `${delivered} personalized email${delivered === 1 ? "" : "s"} sent successfully.`;
			notify(message);
			const { data: historyData, error: historyError } = await supabaseClient.rpc("list_my_outreach_history");
			if (!historyError) setHistory((historyData ?? []) as OutreachHistory[]);
			return result.message || message;
		} catch (error) {
			const message = error instanceof Error ? error.message : "Email delivery failed.";
			return message;
		} finally { setOutreachSending(false); }
	}

	if (!localReady || !authReady || accountSyncing) {
		return <main className="workspace-loading"><span className="workspace-loading-mark"><Sparkles size={20} /></span><b>Loading your private workspace</b><small>Restoring saved profile and account data…</small></main>;
	}

	return (
		<main className="workspace-shell">
			<header className="workspace-topbar">
				<a className="workspace-brand" href="#top" aria-label="Pathway home"><span className="workspace-brand-mark"><ArrowRight size={20} /></span><span>pathway<span>.</span></span></a>
				<nav className="workspace-nav" aria-label="Workspace navigation"><a href="#overview" className="workspace-nav-active">Overview</a><a href="#companies">Companies & roles</a><a href="#activity">Outreach history</a></nav>
				<div className="workspace-top-actions">
					<ThemeSwitcher />
					{accountConnected ? <><span className="workspace-account-pill"><span className="workspace-online-dot" />{user?.email ?? "Signed in"}</span><button className="workspace-account-button" type="button" onClick={() => void signOut()} title="Sign out"><LogOut size={15} /><span>Sign out</span></button></> : <button className="workspace-account-button" type="button" onClick={() => { setAccountMessage(""); setAccountDialog(true); }} disabled={!supabaseConfigured} title={supabaseConfigured ? "Sign in to sync this workspace" : "Supabase is not configured"}><LogIn size={15} /><span>{supabaseConfigured ? "Sign in & sync" : "Device-only mode"}</span></button>}
				</div>
			</header>

			<div className="workspace-main" id="overview">
				<section className="workspace-hero">
					<div className="workspace-hero-copy">
						<div className="workspace-eyebrow"><span className="workspace-eyebrow-dot" /> INTERNATIONAL CAREER WORKSPACE</div>
						<h1>{profile.name ? `Welcome back, ${profile.name.split(" ")[0]}.` : "Your next role, without repeating yourself."}</h1>
						<p>Keep your profile and CV ready, manage opportunities across countries and industries, and prepare individual or batch emails from one private workspace.</p>
						<div className="workspace-hero-actions">
							<button className="workspace-primary-button" type="button" onClick={() => setProfileDialog(true)}><UserRound size={16} /> {isProfilePopulated(profile) ? "Edit candidate profile" : "Set up candidate profile"}</button>
							<button className="workspace-secondary-button" type="button" onClick={() => setEmployerDraft(emptyEmployer())}><Plus size={15} /> Add a company</button>
						</div>
						<div className="workspace-destinations"><Globe2 size={14} /><span>{profile.targetCountries.length ? `${profile.targetCountries.length} target ${profile.targetCountries.length === 1 ? "country" : "countries"}: ${targetSummary}` : targetSummary}</span></div>
					</div>
					<div className="workspace-hero-aside">
						<div className="workspace-progress-ring" style={{ "--progress": `${profileCompletion}%` } as React.CSSProperties}><span>{profileCompletion}<small>%</small></span></div>
						<div><b>Profile readiness</b><small>{resumes.length ? `${resumes.length} CV${resumes.length === 1 ? "" : "s"} attached` : "Attach a CV once to reuse it"}</small><button type="button" onClick={() => setProfileDialog(true)}>Complete profile <ChevronRight size={13} /></button></div>
					</div>
				</section>

				<section className="workspace-metrics" aria-label="Workspace summary">
					<article><span className="workspace-metric-icon metric-violet"><UserRound size={16} /></span><div><small>Profile</small><b>{profileCompletion}%</b><span>Saved details</span></div></article>
					<article><span className="workspace-metric-icon metric-teal"><FileText size={16} /></span><div><small>Candidate CVs</small><b>{resumes.length}</b><span>Private attachments</span></div></article>
					<article><span className="workspace-metric-icon metric-blue"><Building2 size={16} /></span><div><small>Companies</small><b>{companies.length}</b><span>Across your directory</span></div></article>
					<article><span className="workspace-metric-icon metric-amber"><BriefcaseBusiness size={16} /></span><div><small>Roles available</small><b>{openRolesCount}</b><span>Marked open by you</span></div></article>
				</section>

				<section className="workspace-setup-banner">
					<div className="setup-banner-icon"><LockKeyhole size={17} /></div>
					<div><b>{accountConnected ? "Your workspace is syncing securely." : "Save once. Reuse everywhere on this device."}</b><p>{accountConnected ? "Your profile and company data are owner-scoped; CVs are stored in a private bucket." : "Your profile and company list are saved in this browser. Sign in to sync them across devices and upload CVs to private account storage."}</p></div>
					{!accountConnected && supabaseConfigured && <button type="button" onClick={() => { setAccountMessage(""); setAccountDialog(true); }}>Connect account <ArrowRight size={14} /></button>}
					{!supabaseConfigured && <span className="workspace-local-badge"><ShieldCheck size={13} /> Local storage</span>}
				</section>

				<EmployerDirectory
					companies={companies}
					accountConnected={accountConnected}
					emailServiceReady={emailServiceReady}
					onAdd={() => setEmployerDraft(emptyEmployer())}
					onEdit={(employer) => setEmployerDraft({ ...employer })}
					onDelete={(employer) => void deleteEmployer(employer)}
					onCompose={(selected) => setOutreachCompanies(selected)}
					onImport={importEmployers}
				/>

				<section className="workspace-activity" id="activity" aria-labelledby="activity-title">
					<div className="workspace-section-heading compact-heading">
						<div><div className="workspace-eyebrow"><span className="workspace-eyebrow-dot" /> APPLICATION ACTIVITY</div><h2 id="activity-title">Recent outreach.</h2><p>Messages initiated by you, with status from the email provider.</p></div>
						<span className="activity-privacy"><ShieldCheck size={13} /> Private activity</span>
					</div>
					{history.length ? <div className="activity-list">{history.slice(0, 8).map((entry) => <article key={entry.id}><span className={`activity-status activity-${entry.status}`}><Mail size={14} /></span><div><b>{entry.company_name}</b><small>{entry.role_title || "Application email"}</small></div><span className={`activity-pill activity-pill-${entry.status}`}>{entry.status === "sent" ? "Sent" : entry.status === "failed" ? "Failed" : "Sending"}</span><time>{new Date(entry.sent_at || entry.created_at).toLocaleString()}</time></article>)}</div> : <div className="activity-empty"><span><Mail size={19} /></span><div><b>No outreach sent yet</b><small>When you email an employer from the directory, you’ll see the result here.</small></div></div>}
				</section>

				<footer className="workspace-footer"><span>Pathway · job-search workspace</span><span><ShieldCheck size={13} /> Human review stays in control · {themeMeta.name} theme</span></footer>
			</div>

			{profileDialog && <ProfileDialog profile={profile} resumes={resumes} cloudAccount={accountConnected} saving={profileSaving} uploading={resumeUploading} onChange={setProfile} onUpload={(file) => void uploadResume(file)} onSetBase={(resume) => void setBaseResume(resume)} onDeleteResume={(resume) => void deleteResume(resume)} onDownloadResume={(resume) => void downloadResume(resume)} onSave={() => void saveProfile()} onClose={() => setProfileDialog(false)} />}
			{employerDraft && <EmployerDialog employer={employerDraft} saving={employerSaving} onChange={setEmployerDraft} onSave={(employer) => void saveEmployer(employer)} onClose={() => setEmployerDraft(null)} />}
			{outreachCompanies && <OutreachDialog key={outreachCompanies.map((company) => company.id).join(":")} companies={outreachCompanies} profile={profile} resumes={resumes} accountConnected={accountConnected} serviceReady={emailServiceReady} sending={outreachSending} onSend={sendOutreach} onDownloadResume={(resume) => void downloadResume(resume)} onClose={() => setOutreachCompanies(null)} />}
			{accountDialog && <AccountDialog busy={accountBusy} message={accountMessage} onSubmit={submitAccount} onClose={() => setAccountDialog(false)} />}
			{notice && <div className="workspace-toast" role="status"><CheckCircle2 size={16} />{notice}<button type="button" onClick={() => setNotice("")} aria-label="Dismiss notification">×</button></div>}
		</main>
	);
}
