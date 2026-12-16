import type { Employer, Profile, ResumeRecord } from "./workspace-types";

export const PROFILE_STORAGE_KEY = "pathway-profile-v2";
export const EMPLOYERS_STORAGE_KEY = "pathway-employers-v2";
export const RESUMES_STORAGE_KEY = "pathway-resumes-v2";

export function readLocalProfile(): Profile | null {
	try {
		const value = localStorage.getItem(PROFILE_STORAGE_KEY);
		return value ? (JSON.parse(value) as Profile) : null;
	} catch {
		return null;
	}
}

export function writeLocalProfile(profile: Profile) {
	localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
}

export function readLocalEmployers(): Employer[] {
	try {
		const value = localStorage.getItem(EMPLOYERS_STORAGE_KEY);
		return value ? (JSON.parse(value) as Employer[]) : [];
	} catch {
		return [];
	}
}

export function writeLocalEmployers(employers: Employer[]) {
	localStorage.setItem(EMPLOYERS_STORAGE_KEY, JSON.stringify(employers));
}

export function writeLocalResumeMetadata(resumes: ResumeRecord[]) {
	localStorage.setItem(RESUMES_STORAGE_KEY, JSON.stringify(resumes));
}

export function mapProfileFromDatabase(value: Record<string, unknown> | null): Profile | null {
	if (!value) return null;
	const stringValue = (key: string) => (typeof value[key] === "string" ? (value[key] as string) : "");
	return {
		name: stringValue("name"),
		email: stringValue("email"),
		phone: stringValue("phone"),
		address: stringValue("address"),
		city: stringValue("city"),
		region: stringValue("region"),
		postalCode: stringValue("postalCode"),
		linkedinUrl: stringValue("linkedinUrl"),
		currentRole: stringValue("currentRole"),
		targetRole: stringValue("targetRole"),
		country: stringValue("country"),
		targetCountry: stringValue("targetCountry"),
		targetCountries: Array.isArray(value.targetCountries) ? value.targetCountries.filter((item): item is string => typeof item === "string") : [],
		industries: Array.isArray(value.industries) ? value.industries.filter((item): item is string => typeof item === "string") : [],
		qualifications: Array.isArray(value.qualifications) ? value.qualifications.filter((item): item is string => typeof item === "string") : [],
		years: stringValue("years"),
		salaryExpectation: stringValue("salaryExpectation"),
		remoteInterviewPreferred: value.remoteInterviewPreferred !== false,
		visaSponsorshipRequired: value.visaSponsorshipRequired !== false,
		summary: stringValue("summary"),
	};
}

export function mapEmployerFromDatabase(value: Record<string, unknown>): Employer {
	const stringValue = (key: string) => (typeof value[key] === "string" ? (value[key] as string) : "");
	const contactVerifiedAt = stringValue("contact_verified_at") || null;
	const jobVerifiedAt = stringValue("job_verified_at") || null;
	const jobClosesAt = stringValue("job_closes_at");
	return {
		id: stringValue("id"),
		name: stringValue("name"),
		countryCode: stringValue("country_code"),
		industry: stringValue("industry"),
		website: stringValue("website"),
		careersUrl: stringValue("careers_url"),
		address: stringValue("address_line"),
		city: stringValue("city"),
		region: stringValue("region"),
		postalCode: stringValue("postal_code"),
		contactEmail: stringValue("contact_email"),
		contactPhone: stringValue("contact_phone"),
		contactSourceUrl: stringValue("contact_source_url"),
		contactVerified: Boolean(contactVerifiedAt && Date.parse(contactVerifiedAt) > Date.now() - 90 * 86400000),
		contactVerifiedAt,
		roleTitle: stringValue("role_title"),
		jobUrl: stringValue("job_url"),
		jobStatus: value.job_status === "open" || value.job_status === "closed" ? value.job_status : "research",
		jobClosesAt,
		jobVerified: Boolean(jobVerifiedAt && Date.parse(jobVerifiedAt) > Date.now() - 7 * 86400000),
		jobVerifiedAt,
		visaSupportStatus: value.visa_support_status === "confirmed" || value.visa_support_status === "not_supported" ? value.visa_support_status : "unknown",
		notes: stringValue("notes"),
		createdAt: stringValue("created_at"),
		updatedAt: stringValue("updated_at"),
	};
}

export function mapResumeFromDatabase(value: Record<string, unknown>): ResumeRecord {
	return {
		id: String(value.id ?? ""),
		label: String(value.label ?? "CV"),
		storagePath: String(value.storage_path ?? ""),
		mimeType: String(value.mime_type ?? ""),
		fileSizeBytes: Number(value.file_size_bytes ?? 0),
		isBase: Boolean(value.is_base),
		createdAt: String(value.created_at ?? new Date().toISOString()),
		storage: "account",
	};
}
