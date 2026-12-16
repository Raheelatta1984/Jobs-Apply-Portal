export const themeIds = ["aurora", "daylight", "atelier", "terminal"] as const;

export type ThemeId = (typeof themeIds)[number];

export type ThemeDefinition = {
	id: ThemeId;
	name: string;
	shortName: string;
	description: string;
	mode: "dark" | "light";
	metaColor: string;
	swatches: readonly [string, string, string];
};

export const themes: readonly ThemeDefinition[] = [
	{
		id: "aurora",
		name: "Aurora",
		shortName: "Aurora",
		description: "Midnight glass, electric violet and cyan",
		mode: "dark",
		metaColor: "#080b16",
		swatches: ["#7c5cff", "#25d6e8", "#f472b6"],
	},
	{
		id: "daylight",
		name: "Daylight",
		shortName: "Daylight",
		description: "Bright precision with cobalt and teal",
		mode: "light",
		metaColor: "#f5f8ff",
		swatches: ["#315bff", "#00a6a6", "#f05a8a"],
	},
	{
		id: "atelier",
		name: "Atelier",
		shortName: "Atelier",
		description: "Warm editorial paper and terracotta",
		mode: "light",
		metaColor: "#f4efe5",
		swatches: ["#b65336", "#9a7b35", "#4f6f5a"],
	},
	{
		id: "terminal",
		name: "Terminal",
		shortName: "Terminal",
		description: "Phosphor-green, high-contrast operator mode",
		mode: "dark",
		metaColor: "#050a07",
		swatches: ["#48ff9b", "#8affd1", "#d8ff4d"],
	},
];

export const defaultTheme: ThemeId = "aurora";

export function isThemeId(value: unknown): value is ThemeId {
	return typeof value === "string" && themeIds.includes(value as ThemeId);
}

export function getTheme(id: ThemeId): ThemeDefinition {
	return themes.find((theme) => theme.id === id) ?? themes[0];
}

export function nextTheme(id: ThemeId): ThemeId {
	const index = themeIds.indexOf(id);
	return themeIds[(index + 1) % themeIds.length];
}
