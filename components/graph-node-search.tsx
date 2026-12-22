import { useT } from "@/components/i18n";
import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { SearchIcon, XIcon } from "lucide-react";
import { Hint } from "@/components/ui/hint";

const ROW_HEIGHT = 32;
const VISIBLE_ROWS = 8;

export function GraphNodeSearch({ query, onQuery, noMatch, searchInputRef, nodes, onPick }: {
	query: string;
	onQuery: (q: string) => void;
	noMatch: boolean;
	searchInputRef: RefObject<HTMLInputElement | null>;
	nodes: readonly { id: string; name: string }[];
	onPick: (id: string) => void;
}) {
	const t = useT();
	const id = useId();
	const listId = id + "-results";
	const list = useRef<HTMLDivElement>(null);
	const [open, setOpen] = useState(false);
	const [cursor, setCursor] = useState(-1);
	const [firstRow, setFirstRow] = useState(0);
	const count = nodes.length;
	// Keep two extra rows on each side so fractional scroll positions are covered.
	const first = Math.min(firstRow, Math.max(0, count - VISIBLE_ROWS));
	const start = Math.max(0, first - 2);
	const end = Math.min(count, first + VISIBLE_ROWS + 2);
	const active = cursor >= first && cursor < first + VISIBLE_ROWS && cursor < count ? cursor : -1;

	// Arrow Up can reopen a closed list at the last result. Scroll after mount.
	useLayoutEffect(() => {
		const viewport = list.current;
		if (!viewport || cursor < 0) return;
		const top = viewport.scrollTop || 0;
		const height = viewport.clientHeight || VISIBLE_ROWS * ROW_HEIGHT;
		const y = cursor * ROW_HEIGHT;
		viewport.scrollTop = Math.max(y + ROW_HEIGHT - height, Math.min(top, y));
	}, [cursor, open]);

	function reset() {
		setCursor(-1);
		setFirstRow(0);
		if (list.current) list.current.scrollTop = 0;
	}

	function close() {
		setOpen(false);
		reset();
	}

	function update(value: string) {
		reset();
		setOpen(true);
		onQuery(value);
	}

	function pick(index: number) {
		const node = nodes[index];
		if (!node) return;
		close();
		onPick(node.id);
	}

	function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
		if (event.nativeEvent.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
		if (event.key === "Escape" && open) {
			event.preventDefault();
			event.stopPropagation();
			close();
		} else if (count && open && event.key === "Enter") {
			event.preventDefault();
			pick(active < 0 ? first : active);
		} else if (count && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
			event.preventDefault();
			const down = event.key === "ArrowDown";
			const next = active < 0 ? (down ? first : count - 1) : (active + (down ? 1 : -1) + count) % count;
			const top = Math.max(next - VISIBLE_ROWS + 1, Math.min(first, next));
			setOpen(true);
			setCursor(next);
			setFirstRow(top);
		}
	}

	return (
		<div data-graph-search="" className="graph-chrome-fade-in relative w-64 min-w-0 shrink h-9 font-ui text-sm">
			<Hint label={t("Search nodes")} action="find" side="bottom">
				<label htmlFor={id} className="absolute inset-y-0 left-0 flex w-9 cursor-text items-center justify-center text-muted-foreground">
					<SearchIcon aria-hidden className="size-4" />
				</label>
			</Hint>
			<input
				id={id} ref={searchInputRef} value={query} autoComplete="off" spellCheck={false}
				role="combobox" aria-label={t("Search nodes")} placeholder={t("Search…")}
				aria-autocomplete="list" aria-expanded={open} aria-controls={open ? listId : undefined}
				aria-activedescendant={open && active >= 0 ? listId + "-" + active : undefined}
				onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onBlur={close}
				onChange={event => update(event.target.value)} onKeyDown={onKeyDown}
				className="h-full w-full rounded-md border border-border bg-card px-9 text-foreground outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-ring"
			/>
			{query && (
				<button type="button" aria-label={t("Clear search")}
					className="absolute top-1 right-1 grid size-7 place-items-center rounded-sm text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"
					onMouseDown={event => event.preventDefault()}
					onClick={() => { searchInputRef.current?.focus(); update(""); }}>
					<XIcon aria-hidden className="size-3.5" />
				</button>
			)}
			<div className={open ? "absolute inset-x-0 top-full z-30 mt-1.5 rounded-lg border border-border bg-popover p-1 shadow-lg" : "sr-only"}
				onMouseDown={event => event.preventDefault()}>
				<div role="status" className="px-2 py-1.5 text-xs text-muted-foreground">
					{noMatch ? t("No matching nodes.") : open && `${count} ${t.plural(count, "node", "nodes", ["узел", "узла", "узлов"])}`}
				</div>
				{open && (
					<div role="listbox" aria-label={t("Matching nodes")} id={listId} ref={list}
						className="overflow-y-auto overscroll-contain" style={{ maxHeight: "min(" + VISIBLE_ROWS * ROW_HEIGHT + "px, 40dvh)" }}
						onScroll={event => setFirstRow(Math.max(0, Math.floor(event.currentTarget.scrollTop / ROW_HEIGHT)))}>
						<div style={{ height: count * ROW_HEIGHT, paddingTop: start * ROW_HEIGHT }}>
							{nodes.slice(start, end).map((node, offset) => {
								const index = start + offset;
								return (
									<div role="option" key={node.id} id={listId + "-" + index}
										aria-selected={index === active} aria-posinset={index + 1} aria-setsize={count}
										title={node.name} onClick={() => pick(index)}
										style={{ height: ROW_HEIGHT, lineHeight: ROW_HEIGHT + "px" }}
										className="cursor-pointer truncate rounded-sm px-2 text-foreground hover:bg-accent aria-selected:bg-(--lh-accent)/10 aria-selected:text-(--lh-accent-text)">
										{node.name}
									</div>
								);
							})}
						</div>
					</div>
				)}
			</div>
		</div>
	);
}
