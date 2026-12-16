import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
	title: "Pathway — Find your next opportunity",
	description:
		"A thoughtful job-search workspace for international talent. Verify roles, assess fit, and prepare every application with care.",
};

export default function RootLayout({
	children,
}: Readonly<{ children: React.ReactNode }>) {
	return (
		<html lang="en">
			<body>{children}</body>
		</html>
	);
}
