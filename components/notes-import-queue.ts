import { translator, type Translate } from "@/components/i18n/translate";
import { IMPORT_EXTENSIONS, MAX_IMPORT_BYTES, validNotesPath } from "@/lib/notes-import-limits";
import type { NotesImportResult } from "./notes-import";

export const notesPath = (file: File): string => file.webkitRelativePath || file.name;
/** Folder imports silently exclude dot-prefixed files and directories below
 * the chosen root. The root is segment 0 and stays importable even when hidden. */
const hiddenInFolder = (file: File): boolean => file.webkitRelativePath.split("/").slice(1).some((part) => part.startsWith("."));
/** From the last dot of the file name, lower-cased. A dot that starts the name (".DS_Store") or ends it ("notes.") is not an extension. */
const extensionLabel = (name: string): string => {
	const dot = name.lastIndexOf(".");
	return dot > 0 && dot < name.length - 1 ? name.slice(dot).toLowerCase() : "no extension";
};
/** One line per reason for a whole pick, so a big folder cannot flood the error list. */
type Message = (t: Translate) => string;
function unsupportedSummary(extensions: readonly string[]): Message {
	const count = extensions.length;
	const types = [...new Set(extensions)];
	return t => t(count === 1
		? "Skipped 1 file that isn't text, Markdown, or PDF ({types})."
		: "Skipped {count} files that aren't text, Markdown, or PDF ({types}).",
		{ count, types: types.map(type => type === "no extension" ? t(type) : type).join(", ") });
}
const unsafeSummary = (count: number): Message => t => t(count === 1
	? "Skipped 1 file with a name the import can't use (e.g. a ':' in the name)."
	: "Skipped {count} files with names the import can't use (e.g. a ':' in the name).", { count });

export function extractionErrorMessage(message: string, t: Translate): string {
	const missing = /^No (.+) key is set — add one in Settings → Providers$/.exec(message);
	return missing ? t("No {provider} key is set — add one in Settings → Providers", { provider: missing[1]! }) : t(message);
}

function importNotice(notice: string, t: Translate): string {
	if (t.locale === "en") return notice;
	const skipped = /^Scanned pages may have errors\. Skipped (\d+) image-only pages?; OCR is not supported\.$/.exec(notice);
	return skipped ? t("Scanned pages may have errors.") + " " + t("Skipped {count} image-only pages; OCR is not supported.", { count: skipped[1]! }) : t(notice);
}

// Keep only the display fields after each upload. Message formatters must
// not capture a File or the response object for the lifetime of the page.
function fileFailure(path: string, message: string, details = ""): Message {
	return t => `${path}: ${extractionErrorMessage(message, t)}${details}`;
}
function fileNotice(path: string, notice: string): Message {
	return t => `${path}: ${importNotice(notice, t)}`;
}

export class ImportRequestError extends Error {
	constructor(readonly format: Message) {
		super(format(translator("en")));
	}
	forFile(path: string): Message {
		const { format } = this;
		return t => `${path}: ${format(t)}`;
	}
}

export interface ImportQueueSnapshot {
	importing: boolean;
	errors: string[];
	notices: string[];
	completion: number;
}
export const EMPTY_IMPORT_QUEUE: ImportQueueSnapshot = { importing: false, errors: [], notices: [], completion: 0 };

/** PR198's refill-on-completion, one-request-per-file transport, extended to
 * accept later selections. One instance per page, NOT three workers per click.
 * Only pending/in-flight Files are retained; no retry or persisted upload queue. */
export function createNotesImportQueue(post: (files: readonly File[]) => Promise<NotesImportResult[]>) {
	const listeners = new Set<() => void>();
	const pending: { file: File; index: number }[] = [];
	const failures = new Map<number, Message>();
	const notices = new Map<number, Message>();
	let active = 0, sequence = 0, completion = 0;
	// Keep useSyncExternalStore snapshots stable across renders. A language
	// change reformats existing messages without restarting the shared queue.
	const snapshots = new Map<Translate, ImportQueueSnapshot>();
	const getSnapshot = (t = translator("en")) => {
		const cached = snapshots.get(t);
		if (cached) return cached;
		const ordered = (map: Map<number, Message>) => [...map].sort(([a], [b]) => a - b).map(([, format]) => format(t));
		const result = { importing: active > 0 || pending.length > 0, errors: ordered(failures), notices: ordered(notices), completion };
		snapshots.set(t, result);
		return result;
	};
	const publish = (completed = false) => {
		if (completed) completion++;
		snapshots.clear();
		for (const listener of [...listeners]) listener();
	};
	// Normalize a synchronously throwing transport to the same async settlement.
	const send = async (file: File) => post([file]);
	function pump(): void {
		while (active < 3 && pending.length > 0) {
			const { file, index } = pending.shift()!;
			active++;
			void (async () => {
				try {
					const [r] = await send(file);
					if (!r) throw new Error("Invalid import response. Check the graph before retrying.");
					if (!r.ok) {
						const details = [r.provider, r.missing?.join(", "), r.slots?.join(", ")].filter(Boolean);
						failures.set(index, fileFailure(r.filePath, r.error ?? "", r.code ? `\n${[r.code, ...details].join(" — ")}` : ""));
					} else if (r.notice) notices.set(index, fileNotice(r.filePath, r.notice));
				} catch (error) {
					// Never retry an ambiguous response: the merge may have committed.
					const path = notesPath(file);
					const message = error instanceof Error ? error.message : String(error);
					failures.set(index, error instanceof ImportRequestError ? error.forFile(path) : fileFailure(path, message));
				} finally {
					active--;
					pump();
					publish(active === 0 && pending.length === 0);
				}
			})();
		}
	}
	return {
		getSnapshot,
		subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
		append(files: readonly File[]) {
			if (files.length === 0) return;
			if (active === 0 && pending.length === 0) { failures.clear(); notices.clear(); sequence = 0; }
			// Unsafe names and unsupported types are summed up per pick; each summary sits where its first file was.
			const unsafe: number[] = [], unsupported: { index: number; extension: string }[] = [];
			for (const file of files) {
				const index = sequence++;
				const path = notesPath(file);
				if (file.webkitRelativePath && hiddenInFolder(file)) continue;
				if (!validNotesPath(path, file.name)) unsafe.push(index);
				else if (!IMPORT_EXTENSIONS.test(file.name)) unsupported.push({ index, extension: extensionLabel(file.name) });
				else if (file.size > MAX_IMPORT_BYTES) failures.set(index, fileFailure(path, "Too big. Max 25 MB."));
				else pending.push({ file, index });
			}
			if (unsafe.length > 0) failures.set(unsafe[0]!, unsafeSummary(unsafe.length));
			if (unsupported.length > 0) failures.set(unsupported[0]!.index, unsupportedSummary(unsupported.map(({ extension }) => extension)));
			const hadWork = active > 0 || pending.length > 0;
			pump();
			publish(!hadWork);
		},
	};
}
