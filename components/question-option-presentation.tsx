import { useT } from "@/components/i18n";
import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { GlyphMark } from "@/components/ui/glyph-mark";

// Shared with the detached native layout stand-in; no selection or grading policy.
export const QC_OPTION_LIST = "flex flex-col gap-2 pb-2";
export const QC_OPTION_ROW = "flex min-w-0 items-center gap-3 rounded-lg border bg-background/40 px-3 py-2 text-left text-base transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-within:border-ring";
export const QC_OPTION_SELECTED = "border-ring bg-ring/10";
export const QC_OPTION_HIGHLIGHTED = "ring-1 ring-ring";
export const QC_OPTION_MARK = "flex size-5 shrink-0 items-center justify-center border";
// Let markdown wrap or scroll locally rather than widening the row.
export const QC_OPTION_LABEL = "min-w-0 [--lh-prose-size:0.875rem] [overflow-wrap:anywhere]";
export const QC_OPTION_LETTER = "font-ui text-xs font-medium leading-none";
export const ANSWERED_OPTION_LIST = "flex flex-col gap-1.5 text-base";

export function QuestionOptionMark({ multiple, selected, letter }: { multiple: boolean; selected: boolean; letter?: string }) {
	return <span className={cn(QC_OPTION_MARK, multiple ? "rounded-sm" : "rounded-full",
		selected ? "border-ring bg-ring text-(--lh-on-accent)" : "border-muted-foreground/40")}>
		{letter ? <span data-option-letter={letter} className={cn(QC_OPTION_LETTER, !selected && "text-muted-foreground")}>{letter}</span>
			: selected && <span className={cn(multiple ? "text-base leading-none" : "size-1.5 rounded-full bg-current")}>{multiple ? "✓" : ""}</span>}
	</span>;
}

/** One ordinary option; callers own keys, policy, focus and meaning. */
export function QuestionOptionRow({ multiple, selected, highlighted, letter, children, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & {
	multiple: boolean; selected: boolean; highlighted?: boolean; letter?: string; children: ReactNode;
}) {
	return <button type="button" role={multiple ? "checkbox" : "radio"} aria-checked={selected} {...props}
		className={cn(QC_OPTION_ROW, selected ? QC_OPTION_SELECTED : "hover:bg-accent",
			highlighted && QC_OPTION_HIGHLIGHTED, className)}>
		<QuestionOptionMark multiple={multiple} selected={selected} letter={letter} />
		<span className={QC_OPTION_LABEL}>{children}</span>
	</button>;
}

/** Static row. Omitted correctness means an ungraded selection, not incorrect. */
export function AnsweredOptionRow({ selected, correct, letter, children, className, ...props }: HTMLAttributes<HTMLDivElement> & {
	selected: boolean; correct?: boolean; letter?: string; children: ReactNode;
}) {
	const t = useT();
	return <div {...props} className={cn("flex min-w-0 items-center gap-2 rounded-lg border px-3 py-2",
		selected && correct === true && "border-success/60 bg-success/10",
		selected && correct === false && "border-error/60 bg-error/10",
		selected && correct === undefined && "border-primary bg-accent",
		!selected && correct === true && "border-success/40 bg-success/5", className)}>
		{letter && <span data-option-letter={letter} className="w-4 shrink-0 text-center font-ui text-xs font-medium text-muted-foreground">{letter}</span>}
		{correct !== undefined && (
			<span aria-hidden data-mark={correct ? "check" : selected ? "x" : undefined}
				className={cn("flex size-4 shrink-0 items-center", correct ? "text-success" : "text-error")}>
				{(correct || selected) && <GlyphMark kind={correct ? "check" : "x"} className="size-4" />}
			</span>
		)}
		<div className="min-w-0 flex-1">
			{(selected || correct) && (
				<div className="mb-0.5 flex flex-wrap gap-x-1 font-ui text-xs font-medium text-foreground">
					{selected && <span>{t("Your answer")}</span>}
					{selected && correct && <span aria-hidden className="text-muted-foreground">·</span>}
					{correct && <span>{t("Correct answer")}</span>}
				</div>
			)}
			<div data-answered-option-label="" className={cn(QC_OPTION_LABEL, !selected && !correct && "text-muted-foreground")}>{children}</div>
		</div>
	</div>;
}
