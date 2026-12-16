import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";
import "./portal.css";
import "./workspace.css";
import { ThemeProvider } from "./components/theme-provider";

export const metadata: Metadata = {
	title: "Pathway — International job-search workspace",
	description:
		"Save your candidate profile and CV, organize international employers and applications, and send individually reviewed outreach.",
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
