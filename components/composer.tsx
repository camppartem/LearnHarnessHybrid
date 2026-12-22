"use client";

import { useT } from "@/components/i18n";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { ArrowRightIcon, ArrowUpIcon, SquareIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { PathInput } from "@/components/path-input";
import { AttachFilesButton } from "@/components/attach-files-button";
import { useOptionalInteractionLayers } from "./interaction-layers";
import { isInteractionScopeEligible } from "./plugin-input-focus";
import { LearnerImageStrip, type LearnerImageClipboard } from "./learner-image-clipboard";

/**
 * The chat overlay owns the persistent rounded shell so the composer can
 * morph into a question without remounting the shell.
 */
/** What one Enter press does, in precedence order: stop a busy stream,
 *  otherwise send the message, otherwise — practice sessions only — fire
 *  the next-problem signal while the between-problems pause is live
 *  (owner round 16: Enter on an EMPTY composer is the go-ahead; typing
 *  anything makes Enter a send again). Pure so the static-render harness
 *  can pin the decision (key events can't be simulated in
 *  renderToStaticMarkup). */
export function enterAction(state: {
	busy: boolean;
	canSend: boolean;
	/** The between-problems pause is live: practice session, nothing
	 *  active, no turn/compaction in flight (the caller's fold). */
	nextProblem?: boolean;
}): "stop" | "send" | "next" | "none" {
	// Composer steering (owner arc 2026-10-03): while a turn runs, typed
	// text makes Enter a STEER (the queue-and-redirect send); Enter with
	// an empty composer stays the stop shortcut. The button itself keeps
	// the square — Stop stays one click away at all times.
	if (state.busy) return state.canSend ? "send" : "stop";
	if (state.canSend) return "send";
	if (state.nextProblem) return "next";
	return "none";
}

/**
 * Session composer with local keystroke state. The owning Chat keeps the
 * current draft in a ref for send/dictation, so typing doesn't rerender the
 * transcript; revision signals explicit parent-driven draft resets.
 */
export function ChatSessionComposer({
	lesson = false,
	busy,
	value,
	revision,
	onChange,
	onSend,
	onStop,
	sendAllowed,
	dictationActive,
	dictationSlot,
	autoFocus,
	inputRef,
	onEscape,
	placeholder,
	nextProblem,
	onNext,
	pendingInput = false,
	clipboard,
}: {
	lesson?: boolean;
	busy: boolean;
	value: string;
	revision: number;
	onChange: (value: string) => void;
	onSend: () => void;
	onStop: () => void;
	sendAllowed: boolean;
	dictationActive: boolean;
	dictationSlot?: React.ReactNode;
	autoFocus?: boolean;
	inputRef?: React.RefObject<HTMLDivElement | null>;
	onEscape?: () => void;
	placeholder?: string;
	nextProblem?: boolean;
	onNext?: () => void;
	pendingInput?: boolean;
	clipboard?: LearnerImageClipboard;
}) {
	const [draft, setDraft] = useState(value);
	useLayoutEffect(() => { setDraft(value); }, [revision, value]);
	const canSend = sendAllowed && (draft.trim().length > 0 || dictationActive || pendingInput || !!clipboard?.images.length);
	const applyDraft = useCallback((next: string) => {
		setDraft(next);
		onChange(next);
	}, [onChange]);

	return (
		<Composer
			lesson={lesson}
			dictationSlot={dictationSlot}
			busy={busy}
			value={draft}
			onChange={applyDraft}
			onSend={onSend}
			onStop={onStop}
			canSend={canSend}
			autoFocus={autoFocus}
			inputRef={inputRef}
			onEscape={onEscape}
			placeholder={placeholder}
			nextProblem={nextProblem}
			onNext={onNext}
			clipboard={clipboard}
		/>
	);
}

export function Composer({
	dictationSlot,
	lesson = false,
	busy,
	value,
	onChange,
	onSend,
	onStop,
	canSend,
	autoFocus,
	inputRef,
	onEscape,
	placeholder,
	nextProblem = false,
	onNext,
	defaultDropTarget = true,
	fileInsertion = true,
	clipboard,
}: {
	dictationSlot?: React.ReactNode;
	/** Teaching sessions give the editor its own row above the actions. */
	lesson?: boolean;
	busy: boolean;
	value: string;
	onChange: (v: string) => void;
	onSend: () => void;
	onStop: () => void;
	canSend: boolean;
	autoFocus?: boolean;
	/** The page's handle to the textarea — the dictation-end focus (owner,
	 *  2026-10-01): a run ending hands the cursor to the bare composer. */
	inputRef?: React.RefObject<HTMLDivElement | null>;
	/** Escape while a dictation runs stops it (STT wave, 2026-09-17). No-op
	 *  when absent — Esc otherwise means nothing in the composer. */
	onEscape?: () => void;
	/** The textarea's placeholder (owner refinement round, 2026-09-24):
	 *  active sessions read "Ask, answer, or steer the lesson…"; the fresh
	 *  new-session page asks the graph view's opening question instead. */
	placeholder?: string;
	/** The practice pause is live (owner round 16): Enter on the empty
	 *  composer fires the next-problem signal instead of doing nothing —
	 *  the keyboard-first move-on. */
	nextProblem?: boolean;
	/** The signal's dispatcher (send({type:"next"})) — the chip and the
	 *  empty-Enter share it. */
	onNext?: () => void;
	/** Neutral plugin composers opt out without changing core defaults. */
	defaultDropTarget?: boolean;
	fileInsertion?: boolean;
	/** Only the in-session native composer opts into learner image paste. */
	clipboard?: LearnerImageClipboard;
}) {
	const t = useT();
	const controller = useOptionalInteractionLayers();
	const act = () => {
		const action = enterAction({ busy, canSend, nextProblem });
		if (action === "stop") onStop();
		else if (action === "send") onSend();
		else if (action === "next") onNext?.();
	};
	const ownInputRef = useRef<HTMLDivElement>(null);
	const editorRef = inputRef ?? ownInputRef;
	// Keep the editor stable when typing changes Next problem into Send.
	const stacked = lesson || nextProblem;
	return (
		<form
			data-testid="composer"
			className={cn("flex flex-col gap-1.5", dictationSlot && "@container/prompt", stacked ? "p-2" : "p-1.5")}
			onSubmit={(e) => {
				e.preventDefault();
				act();
			}}
		>
			{clipboard && <LearnerImageStrip clipboard={clipboard} />}
			<div className={stacked ? "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-1.5" : "flex flex-wrap items-end justify-end gap-1.5"}>
			<PathInput
				ref={editorRef}
				value={value}
				onValueChange={onChange}
				onPasteImages={clipboard?.onPasteImages}
				defaultDropTarget={defaultDropTarget}
				fileInsertion={fileInsertion}
				onKeyDown={(e) => {
					if (!isInteractionScopeEligible(e.currentTarget, controller)) return;
					// Esc ends dictation before anything else Esc might someday mean
					// here (the dictate decisions: click-again or Esc to stop).
					// stopPropagation claims the Esc (keyboard wave A): the
					// window-level chain must not also abort a turn under us.
					if (e.key === "Escape" && onEscape) {
						controller?.claimEscape(e);
						e.preventDefault();
						e.stopPropagation();
						onEscape();
						return;
					}
					// Chat convention: Enter sends, Shift+Enter is a newline.
					// ⌘/Ctrl+Enter also sends — the universal submit shortcut
					// across every input in the app (thinking field, answers).
					if (e.key === "Enter" && (e.metaKey || e.ctrlKey || !e.shiftKey)) {
						e.preventDefault();
						act();
					}
				}}
				placeholder={placeholder ?? t("Ask, answer, or steer the lesson…")}
				autoFocus={autoFocus}
				className={cn(
					"field-sizing-content lh-input max-h-48 resize-none bg-transparent outline-none placeholder:text-muted-foreground",
					stacked ? "col-span-2 min-h-12 px-2 py-1" : "min-h-10 flex-1 px-2.5 py-2 @max-[380px]/prompt:basis-full",
				)}
			/>
			<div className={stacked ? "flex items-center gap-1" : "contents"}>
				<AttachFilesButton editorRef={editorRef} compact={stacked} />
				{dictationSlot}
			</div>
			{/* The button follows the text (owner report 2026-10-03): while
				 a turn runs WITH text typed it stays the SEND affordance
				 (click = steer — steering must be clickable, not Enter-only);
				 only an empty composer morphs it to Stop. ESC keeps its
				 confirm-popup abort in every state, so stop is never
				 unreachable. No tooltip — the arrow glyph is the affordance
				 (owner, subtlety round 2026-09-25).

				 THE NEXT MORPH (owner round 16 refinement, 2026-10-06): an
				 empty composer in the practice pause morphs the button into
				 a wide green NEXT PROBLEM — the affordance IS the button
				 (click and Enter share one lane), and typing anything
				 returns the regular send. The green is the app's correct-
				 answer register (answered-card's success token). */}
				{nextProblem && !busy && !canSend ? (
					<button
						type="submit"
						data-testid="next-problem-button"
						aria-label={t("Next problem")}
						className="flex h-10 items-center justify-center justify-self-end gap-1.5 rounded-[10px] bg-success px-4 font-ui text-sm font-medium text-background transition-colors hover:bg-success/85"
					>
						{t("Next problem")}
						<ArrowRightIcon className="size-4" />
					</button>
				) : (
					<button
						type="submit"
						aria-label={busy && !canSend ? t("Stop") : t("Send")}
						disabled={!busy && !canSend}
						className={cn(
							"flex shrink-0 items-center justify-center rounded-full transition-colors",
							stacked ? "size-8 justify-self-end" : "size-10",
							busy && !canSend
								? "bg-secondary text-foreground hover:bg-accent"
								: "bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-40",
						)}
					>
						{busy && !canSend ? <SquareIcon className={stacked ? "size-3.5" : "size-4"} /> : <ArrowUpIcon className={stacked ? "size-4" : "size-5"} />}
					</button>
				)}
			</div>
		</form>
	);
}
