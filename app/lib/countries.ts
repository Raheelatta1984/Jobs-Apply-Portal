import { getData } from "country-list";

export type CountryOption = { code: string; name: string };

export const countries: CountryOption[] = getData()
	.map(({ code, name }) => ({
		code: code.toUpperCase(),
		name: name.replace(/\s*\((the|of the)\)$/i, ""),
	}))
	.sort((a, b) => a.name.localeCompare(b.name));

const countryNames = new Map(countries.map((country) => [country.code, country.name]));

export function countryName(code: string) {
	return countryNames.get(code.toUpperCase()) ?? code;
}

export function countryCodeForName(name: string) {
	const normalized = name.trim().toLocaleLowerCase();
	return (
		countries.find(
			(country) => country.name.toLocaleLowerCase() === normalized,
		)?.code ??
		countries.find((country) => country.code.toLocaleLowerCase() === normalized)
			?.code ??
		""
	);
}
