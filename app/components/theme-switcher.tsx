"use client";

import { Check, ChevronDown, Palette } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { themes } from "../lib/themes";
import { useTheme } from "./theme-provider";

export default function ThemeSwitcher() {
	const { theme, themeMeta, setTheme } = useTheme();
	const [open, setOpen] = useState(false);
	const rootRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		if (!open) return;
		const onPointerDown = (event: PointerEvent) => {
			if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
		};
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape") setOpen(false);
		};
		document.addEventListener("pointerdown", onPointerDown);
		document.addEventListener("keydown", onKeyDown);
		return () => {
			document.removeEventListener("pointerdown", onPointerDown);
			document.removeEventListener("keydown", onKeyDown);
		};
	}, [open]);

	return (
		<div className="theme-switcher" ref={rootRef}>
			<button
				type="button"
				className="theme-trigger"
				aria-haspopup="listbox"
				aria-expanded={open}
				aria-label={`Change theme. Current theme: ${themeMeta.name}`}
				onClick={() => setOpen((value) => !value)}
			>
				<span
					className="theme-trigger-swatch"
					style={
						{
							"--swatch-a": themeMeta.swatches[0],
							"--swatch-b": themeMeta.swatches[1],
							"--swatch-c": themeMeta.swatches[2],
						} as CSSProperties
					}
				>
					<Palette size={14} />
				</span>
				<span className="theme-trigger-label">{themeMeta.shortName}</span>
				<ChevronDown size={14} className={open ? "chevron-open" : ""} />
			</button>

			{open && (
				<div className="theme-menu" role="listbox" aria-label="Visual themes">
					<div className="theme-menu-head">
						<div>
							<b>Appearance</b>
							<span>Choose your workspace atmosphere</span>
						</div>
						<span className="theme-menu-count">04</span>
					</div>
					{themes.map((definition) => {
						const selected = definition.id === theme;
						return (
							<button
								type="button"
								key={definition.id}
								role="option"
								aria-selected={selected}
								className={`theme-option ${selected ? "is-selected" : ""}`}
								onClick={() => {
									setTheme(definition.id);
									setOpen(false);
								}}
							>
								<span
									className="theme-preview"
									data-theme-preview={definition.id}
									aria-hidden="true"
								>
									<i />
									<i />
									<i />
								</span>
								<span className="theme-option-copy">
									<b>{definition.name}</b>
									<small>{definition.description}</small>
								</span>
								{selected && <Check size={16} className="theme-check" />}
							</button>
						);
					})}
					<div className="theme-menu-foot">
						<span>Saved to this browser</span>
						<span>
							<kbd>⇧</kbd> <kbd>⌘</kbd> <kbd>L</kbd> to cycle
						</span>
					</div>
				</div>
			)}
		</div>
	);
}
