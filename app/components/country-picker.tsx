"use client";

import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { countries, countryName } from "../lib/countries";

type CountryPickerProps = {
	selected: string[];
	onChange: (codes: string[]) => void;
	multiple?: boolean;
	label?: string;
};

export default function CountryPicker({
	selected,
	onChange,
	multiple = true,
	label = "Search countries",
}: CountryPickerProps) {
	const [query, setQuery] = useState("");
	const [open, setOpen] = useState(false);
	const [menuStyle, setMenuStyle] = useState<CSSProperties | null>(null);
	const listId = useId();
	const boxRef = useRef<HTMLDivElement>(null);
	const matches = useMemo(() => {
		const term = query.trim().toLocaleLowerCase();
		return countries
			.filter(
				(country) =>
					!selected.includes(country.code) &&
					(!term ||
						country.name.toLocaleLowerCase().includes(term) ||
						country.code.toLocaleLowerCase().includes(term)),
			)
			.slice(0, 30);
	}, [query, selected]);

	useEffect(() => {
		if (!open) return;
		const reposition = () => {
			const rect = boxRef.current?.getBoundingClientRect();
			if (!rect) return;
			const width = Math.min(Math.max(rect.width, 240), window.innerWidth - 16);
			const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
			const spaceBelow = Math.max(100, window.innerHeight - rect.bottom - 16);
			const spaceAbove = Math.max(100, rect.top - 16);
			const placeAbove = spaceBelow < 190 && spaceAbove > spaceBelow;
			const maxHeight = Math.min(250, placeAbove ? spaceAbove : spaceBelow);
			const top = placeAbove
				? Math.max(8, rect.top - maxHeight - 5)
				: Math.min(rect.bottom + 5, window.innerHeight - maxHeight - 8);
			setMenuStyle({ position: "fixed", top, left, width, maxHeight, zIndex: 110 });
		};
		reposition();
		window.addEventListener("resize", reposition);
		document.addEventListener("scroll", reposition, true);
		return () => {
			window.removeEventListener("resize", reposition);
			document.removeEventListener("scroll", reposition, true);
		};
	}, [open]);

	function choose(code: string) {
		const next = multiple ? [...selected, code] : [code];
		onChange(next);
		setQuery("");
		if (!multiple) setOpen(false);
	}

	return (
		<div className="country-picker">
			<div className="country-picker-box" ref={boxRef}>
				{selected.map((code) => (
					<span className="country-chip" key={code}>
						{countryName(code)}
						<button
							type="button"
							aria-label={`Remove ${countryName(code)}`}
							onClick={(event) => {
								event.stopPropagation();
								onChange(selected.filter((item) => item !== code));
							}}
						>
							<X size={12} />
						</button>
					</span>
				))}
				<label className="country-picker-search">
					<Search size={14} aria-hidden="true" />
					<input
						role="combobox"
						aria-label={label}
						aria-expanded={open}
						aria-controls={listId}
						aria-autocomplete="list"
						value={query}
						onFocus={() => setOpen(true)}
						onChange={(event) => {
							setQuery(event.target.value);
							setOpen(true);
						}}
						onKeyDown={(event) => {
							if (event.key === "Escape") setOpen(false);
							if (event.key === "Enter" && matches[0]) {
								event.preventDefault();
								choose(matches[0].code);
							}
						}}
						placeholder={multiple ? "Add a country…" : "Choose a country…"}
					/>
					<ChevronDown size={14} aria-hidden="true" />
				</label>
			</div>
			{open && menuStyle && typeof document !== "undefined" && createPortal(
				<>
					<button type="button" className="country-picker-scrim" aria-label="Close country list" onClick={() => setOpen(false)} />
					<div id={listId} className="country-picker-menu" role="listbox" aria-label="Countries" style={menuStyle}>
						{matches.length > 0 ? (
							matches.map((country) => (
								<button
									type="button"
									role="option"
									aria-selected={selected.includes(country.code)}
									key={country.code}
									onClick={() => choose(country.code)}
								>
									<span>{country.name}</span>
									<small>{country.code}</small>
									{selected.includes(country.code) && <Check size={13} />}
								</button>
							))
						) : (
							<p className="country-picker-empty">No countries match that search.</p>
						)}
						<div className="country-picker-foot">{countries.length} countries and territories</div>
					</div>
				</>,
				document.body,
			)}
		</div>
	);
}
