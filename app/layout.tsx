import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";
import "./portal.css";
import { ThemeProvider } from "./components/theme-provider";

export const metadata: Metadata = {
	title: "Pathway — Agentic job-search workspace",
	description:
		"A thoughtful, evidence-first job-search portal for international talent. Discover, verify, tailor and review every application with care.",
};

export default function RootLayout({
	children,
}: Readonly<{ children: React.ReactNode }>) {
	return (
		<html lang="en" suppressHydrationWarning>
			<head>
				<meta name="theme-color" content="#080b16" />
				{/* Validates and applies the saved theme before paint to avoid a flash. */}
				<Script id="theme-boot" src="/theme-boot.js" strategy="beforeInteractive" />
			</head>
			<body>
				<ThemeProvider>{children}</ThemeProvider>
			</body>
		</html>
	);
}
