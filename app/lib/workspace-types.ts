export type Profile = {
	name: string;
	email: string;
	phone: string;
	address: string;
	city: string;
	region: string;
	postalCode: string;
	linkedinUrl: string;
	currentRole: string;
	targetRole: string;
	country: string;
	targetCountry: string;
	targetCountries: string[];
	industries: string[];
	qualifications: string[];
	years: string;
	salaryExpectation: string;
	remoteInterviewPreferred: boolean;
	visaSponsorshipRequired: boolean;
	summary: string;
};

export type JobStatus = "research" | "open" | "closed";
export type VisaSupportStatus = "unknown" | "confirmed" | "not_supported";

export type Employer = {
	id: string;
	name: string;
	countryCode: string;
	industry: string;
	website: string;
	careersUrl: string;
	address: string;
	city: string;
	region: string;
	postalCode: string;
	contactEmail: string;
	contactPhone: string;
	contactSourceUrl: string;
	contactVerified: boolean;
	contactVerifiedAt?: string | null;
	roleTitle: string;
	jobUrl: string;
	jobStatus: JobStatus;
	jobClosesAt: string;
	jobVerified: boolean;
	jobVerifiedAt?: string | null;
	visaSupportStatus: VisaSupportStatus;
	notes: string;
	createdAt?: string;
	updatedAt?: string;
};

export type ResumeRecord = {
	id: string;
	label: string;
	mimeType: string;
	fileSizeBytes: number;
	createdAt: string;
	isBase: boolean;
	storagePath?: string;
	storage: "device" | "account";
};

export const emptyProfile: Profile = {
	name: "",
	email: "",
	phone: "",
	address: "",
	city: "",
	region: "",
	postalCode: "",
	linkedinUrl: "",
	currentRole: "",
	targetRole: "",
	country: "",
	targetCountry: "New Zealand",
	targetCountries: ["NZ"],
	industries: [],
	qualifications: [],
	years: "",
	salaryExpectation: "",
	remoteInterviewPreferred: true,
	visaSponsorshipRequired: true,
	summary: "",
};

export const emptyEmployer = (): Employer => ({
	id: crypto.randomUUID(),
	name: "",
	countryCode: "NZ",
	industry: "Education & research",
	website: "",
	careersUrl: "",
	address: "",
	city: "",
	region: "",
	postalCode: "",
	contactEmail: "",
	contactPhone: "",
	contactSourceUrl: "",
	contactVerified: false,
	roleTitle: "",
	jobUrl: "",
	jobStatus: "research",
	jobClosesAt: "",
	jobVerified: false,
	visaSupportStatus: "unknown",
	notes: "",
});
