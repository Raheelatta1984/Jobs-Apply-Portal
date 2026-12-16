import { countryCodeForName } from "./countries";
import { industries } from "./industries";
import { emptyEmployer, type Employer } from "./workspace-types";

type ParsedCsv = { records: Employer[]; errors: string[] };

function parseRows(source: string) {
	const rows: string[][] = [];
	let row: string[] = [];
	let field = "";
	let quoted = false;
	for (let index = 0; index < source.length; index += 1) {
		const character = source[index];
		if (character === '"') {
			if (quoted && source[index + 1] === '"') {
				field += '"';
				index += 1;
			} else {
				quoted = !quoted;
			}
		} else if (character === "," && !quoted) {
			row.push(field.trim());
			field = "";
		} else if ((character === "\n" || character === "\r") && !quoted) {
			if (character === "\r" && source[index + 1] === "\n") index += 1;
			row.push(field.trim());
			if (row.some(Boolean)) rows.push(row);
			row = [];
			field = "";
		} else {
			field += character;
		}
	}
	if (quoted) throw new Error("The CSV has an opening quote with no matching closing quote.");
	row.push(field.trim());
	if (row.some(Boolean)) rows.push(row);
	return rows;
}

function truthy(value: string | undefined) {
	return ["true", "yes", "1", "checked"].includes((value ?? "").trim().toLocaleLowerCase());
}

function normalizedHeader(header: string) {
	return header.trim().toLocaleLowerCase().replace(/[\s-]+/g, "_");
}

export function parseEmployerCsv(source: string): ParsedCsv {
	if (source.length > 5_000_000) throw new Error("CSV files must be 5 MB or smaller.");
	const rows = parseRows(source);
	if (rows.length < 2) throw new Error("Add a header row and at least one company row.");
	const headers = rows[0].map(normalizedHeader);
	const getValue = (cells: string[], ...names: string[]) => {
		const index = names.map((name) => headers.indexOf(name)).find((position) => position >= 0);
		return index === undefined ? "" : cells[index]?.trim() ?? "";
	};
	if (headers.length > 60) throw new Error("The CSV has too many columns.");
	if (rows.length - 1 > 500) throw new Error("Import up to 500 companies per CSV file.");
	const records: Employer[] = [];
	const errors: string[] = [];
	for (const [rowIndex, cells] of rows.slice(1).entries()) {
		const lineNumber = rowIndex + 2;
		const name = getValue(cells, "company_name", "company", "name");
		const countryValue = getValue(cells, "country_code", "country");
		const countryCode = countryCodeForName(countryValue);
		const rawIndustry = getValue(cells, "industry", "sector");
		if (!name || !countryCode || !rawIndustry) {
			errors.push(`Row ${lineNumber}: company name, valid country and industry are required.`);
			continue;
		}
		const record = emptyEmployer();
		record.name = name.slice(0, 180);
		record.countryCode = countryCode;
		record.industry = industries.find((industry) => industry.toLocaleLowerCase() === rawIndustry.toLocaleLowerCase()) ?? (rawIndustry.slice(0, 100) || "Other");
		record.address = getValue(cells, "address", "address_line");
		record.city = getValue(cells, "city", "town");
		record.region = getValue(cells, "region", "state", "province");
		record.postalCode = getValue(cells, "postal_code", "postcode");
		record.website = getValue(cells, "website", "company_website");
		record.careersUrl = getValue(cells, "careers_url", "careers_page");
		record.contactEmail = getValue(cells, "contact_email", "email");
		if (record.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(record.contactEmail)) {
			errors.push(`Row ${lineNumber}: the contact email is not valid.`);
			continue;
		}
		record.contactPhone = getValue(cells, "contact_phone", "phone", "mobile");
		record.contactSourceUrl = getValue(cells, "contact_source_url", "contact_source");
		record.roleTitle = getValue(cells, "role_title", "job_title");
		record.jobUrl = getValue(cells, "job_url", "job_listing_url");
		record.jobClosesAt = getValue(cells, "job_closes_at", "closing_date");
		if (record.jobClosesAt && Number.isNaN(Date.parse(record.jobClosesAt))) {
			errors.push(`Row ${lineNumber}: the closing date is invalid.`);
			continue;
		}
		record.visaSupportStatus = getValue(cells, "visa_support_status", "visa_support").toLocaleLowerCase() === "confirmed" ? "confirmed" : getValue(cells, "visa_support_status", "visa_support").toLocaleLowerCase() === "not_supported" ? "not_supported" : "unknown";
		record.notes = getValue(cells, "notes");
		record.contactVerified = truthy(getValue(cells, "contact_verified"));
		record.contactVerifiedAt = record.contactVerified ? new Date().toISOString() : null;
		const requestedOpen = getValue(cells, "job_status", "status").toLocaleLowerCase() === "open";
		record.jobVerified = requestedOpen && truthy(getValue(cells, "job_verified"));
		record.jobVerifiedAt = record.jobVerified ? new Date().toISOString() : null;
		record.jobStatus = requestedOpen && record.jobVerified && record.roleTitle && /^https?:\/\//i.test(record.jobUrl) ? "open" : getValue(cells, "job_status", "status").toLocaleLowerCase() === "closed" ? "closed" : "research";
		record.contactVerified = record.contactVerified && Boolean(record.contactEmail && /^https?:\/\//i.test(record.contactSourceUrl));
		if (!record.contactVerified) record.contactVerifiedAt = null;
		record.jobVerified = record.jobStatus === "open" && record.jobVerified;
		if (!record.jobVerified) record.jobVerifiedAt = null;
		record.id = crypto.randomUUID();
		records.push(record);
	}
	if (records.length === 0) throw new Error(errors[0] ?? "No valid company rows were found.");
	return { records, errors };
}

export const employerCsvTemplate = [
	"company_name,country_code,industry,address,city,region,postal_code,website,careers_url,contact_email,contact_phone,contact_source_url,contact_verified,role_title,job_url,job_status,job_verified,job_closes_at,visa_support_status,notes",
	"Example Education Group,NZ,Education & research,1 Sample Street,Auckland,Auckland,1010,https://example.org,https://example.org/careers,careers@example.org,+64 9 555 0100,https://example.org/contact,no,Primary teacher,https://example.org/jobs/123,research,no,,unknown,Replace with verified public information",
].join("\r\n");
