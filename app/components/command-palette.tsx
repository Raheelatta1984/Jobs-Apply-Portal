"use client";

import { ArrowRight, Command, CornerDownLeft, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

export type CommandAction = {
	id: string;
	label: string;
	detail: string;
	keywords: string;
	icon: LucideIcon;
	run: () => void;
};

type CommandPaletteProps = {
	open: boolean;
	onClose: () => void;
	actions: readonly CommandAction[];
};

export default function CommandPalette({
	open,
	onClose,
	actions,
}: CommandPaletteProps) {
	const [query, setQuery] = useState("");
	const [activeIndex, setActiveIndex] = useState(0);
	const inputRef = useRef<HTMLInputElement>(null);

	useEffect(() => {
		if (!open) return;
		setQuery("");
		setActiveIndex(0);
		const frame = window.requestAnimationFrame(() => inputRef.current?.focus());
		return () => window.cancelAnimationFrame(frame);
	}, [open]);

	const filtered = useMemo(() => {
		const term = query.trim().toLocaleLowerCase();
		if (!term) return actions;
		return actions.filter((action) =>
			`${action.label} ${action.detail} ${action.keywords}`
				.toLocaleLowerCase()
				.includes(term),
		);
	}, [actions, query]);

	if (!open) return null;

	const execute = (action: CommandAction | undefined) => {
		if (!action) return;
		action.run();
		onClose();
	};

	return (
		<div className="command-backdrop" role="presentation">
			<button
				type="button"
				className="command-dismiss"
				aria-label="Close command palette"
				tabIndex={-1}
				onClick={onClose}
			/>
			<section
				className="command-palette"
				role="dialog"
				aria-modal="true"
				aria-label="Pathway command palette"
			>
				<div className="command-input-row">
					<span className="command-symbol">
						<Command size={18} />
					</span>
					<input
						ref={inputRef}
						value={query}
						onChange={(event) => {
							setQuery(event.target.value);
							setActiveIndex(0);
						}}
						onKeyDown={(event) => {
							if (event.key === "Escape") {
								event.preventDefault();
								onClose();
							}
							if (event.key === "ArrowDown") {
								event.preventDefault();
								setActiveIndex((index) =>
									filtered.length ? (index + 1) % filtered.length : 0,
								);
							}
							if (event.key === "ArrowUp") {
								event.preventDefault();
								setActiveIndex((index) =>
									filtered.length
										? (index - 1 + filtered.length) % filtered.length
										: 0,
								);
							}
							if (event.key === "Enter") {
								event.preventDefault();
								execute(filtered[activeIndex]);
							}
						}}
						placeholder="Ask Pathway or jump to an action…"
						aria-label="Search commands"
					/>
					<button
						type="button"
						className="icon-button"
						onClick={onClose}
						aria-label="Close command palette"
					>
						<X size={17} />
					</button>
				</div>
				<div className="command-results" role="listbox" aria-label="Commands">
					<div className="command-group-label">SUGGESTED ACTIONS</div>
					{filtered.length === 0 ? (
						<div className="command-empty">
							<Command size={20} />
							<b>No matching action</b>
							<span>Try “profile”, “saved”, “theme”, or “verify”.</span>
						</div>
					) : (
						filtered.map((action, index) => {
							const Icon = action.icon;
							const active = index === activeIndex;
							return (
								<button
									type="button"
									key={action.id}
									role="option"
									aria-selected={active}
									className={`command-item ${active ? "is-active" : ""}`}
									onMouseEnter={() => setActiveIndex(index)}
									onClick={() => execute(action)}
								>
									<span className="command-icon">
										<Icon size={16} />
									</span>
									<span className="command-item-copy">
										<b>{action.label}</b>
										<small>{action.detail}</small>
									</span>
									{active ? (
										<CornerDownLeft size={15} />
									) : (
										<ArrowRight size={14} className="command-arrow" />
									)}
								</button>
							);
						})
					)}
				</div>
				<div className="command-foot">
					<span>
						<kbd>↑</kbd> <kbd>↓</kbd> navigate <i /> <kbd>↵</kbd> run
					</span>
					<span>Prototype · every action stays under your control</span>
				</div>
			</section>
		</div>
	);
}
