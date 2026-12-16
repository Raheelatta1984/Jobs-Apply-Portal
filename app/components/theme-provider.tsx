"use client";

import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useState,
	type ReactNode,
} from "react";
import {
	defaultTheme,
	getTheme,
	isThemeId,
	nextTheme,
	type ThemeDefinition,
	type ThemeId,
} from "../lib/themes";

export const THEME_STORAGE_KEY = "pathway-theme";

type ThemeContextValue = {
	theme: ThemeId;
	themeMeta: ThemeDefinition;
	setTheme: (theme: ThemeId) => void;
	cycleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function applyTheme(theme: ThemeId) {
	if (typeof document === "undefined") return;
	const definition = getTheme(theme);
	const root = document.documentElement;
	root.dataset.theme = theme;
	root.style.colorScheme = definition.mode;
	document
		.querySelector('meta[name="theme-color"]')
		?.setAttribute("content", definition.metaColor);
}

function persistTheme(theme: ThemeId) {
	try {
		localStorage.setItem(THEME_STORAGE_KEY, theme);
	} catch {
		/* Private browsing or disabled storage: the active theme still works. */
	}
}

export function ThemeProvider({ children }: { children: ReactNode }) {
	const [theme, setThemeState] = useState<ThemeId>(defaultTheme);

	useEffect(() => {
		let initial: ThemeId = defaultTheme;
		try {
			const stored = localStorage.getItem(THEME_STORAGE_KEY);
			const bootTheme = document.documentElement.dataset.theme;
			if (isThemeId(stored)) initial = stored;
			else if (isThemeId(bootTheme)) initial = bootTheme;
		} catch {
			/* Use the boot theme already applied by the inline script. */
		}
		setThemeState(initial);
		applyTheme(initial);

		const onStorage = (event: StorageEvent) => {
			if (event.key === THEME_STORAGE_KEY && isThemeId(event.newValue)) {
				setThemeState(event.newValue);
				applyTheme(event.newValue);
			}
		};
		window.addEventListener("storage", onStorage);
		return () => window.removeEventListener("storage", onStorage);
	}, []);

	const setTheme = useCallback((next: ThemeId) => {
		setThemeState(next);
		applyTheme(next);
		persistTheme(next);
	}, []);

	const cycleTheme = useCallback(() => {
		setTheme(nextTheme(theme));
	}, [setTheme, theme]);

	useEffect(() => {
		const onKeyDown = (event: KeyboardEvent) => {
			if (
				(event.metaKey || event.ctrlKey) &&
				event.shiftKey &&
				event.key.toLowerCase() === "l"
			) {
				event.preventDefault();
				cycleTheme();
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [cycleTheme]);

	const value = useMemo<ThemeContextValue>(
		() => ({ theme, themeMeta: getTheme(theme), setTheme, cycleTheme }),
		[cycleTheme, setTheme, theme],
	);

	return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
	const context = useContext(ThemeContext);
	if (!context) {
		throw new Error("useTheme must be used inside ThemeProvider");
	}
	return context;
}
