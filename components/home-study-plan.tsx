"use client";

import { useT } from "@/components/i18n";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { ChevronDownIcon } from "lucide-react";
import type { HomePlanNode } from "./home-data";
import { Button } from "./ui/button";

const steps = {
	current: { label: "Current", segment: "bg-(--lh-accent)", marker: "border-(--lh-accent) bg-(--lh-accent) bg-clip-content p-0.5" },
	visited: { label: "Visited", segment: "bg-foreground/80", marker: "border-muted-foreground bg-muted-foreground" },
	upcoming: { label: "Upcoming", segment: "bg-foreground/15", marker: "border-muted-foreground/60" },
};

function PlanSteps({ title, plan }: { title: string; plan: HomePlanNode[] }) {
	const t = useT();
	const current = plan.findIndex(node => node.status === "current");
	return <>
		<div className="flex items-baseline justify-between gap-3">
			<h3 className="min-w-0 font-title wrap-anywhere">{title}</h3>
			{current >= 0 && (
				<span className="shrink-0 text-xs text-muted-foreground tabular-nums">
					<span className="sr-only">{t("Current step")} </span>{current + 1} / {plan.length}
				</span>
			)}
		</div>
		<div aria-hidden="true" className="mt-3.5 mb-4 flex" style={{ gap: `min(4px, ${30 / plan.length}%)` }}>
			{plan.map(node => <span key={node.id} className={`h-[3px] flex-1 rounded-full ${steps[node.status].segment}`} />)}
		</div>
		<ol>
			{plan.map(({ id, title, status }) => (
				<li key={id} aria-current={status === "current" ? "step" : undefined}
					className="relative flex min-h-10 items-start gap-3 py-2.5 leading-5 text-muted-foreground aria-[current=step]:font-medium aria-[current=step]:text-(--lh-accent) after:absolute after:top-7 after:-bottom-3 after:left-[7px] after:w-px after:bg-foreground/15 last:after:hidden">
					<span aria-hidden="true" className={`mt-0.5 size-4 shrink-0 rounded-full border ${steps[status].marker}`} />
					<span className="min-w-0 wrap-anywhere"><span className="sr-only">{t(steps[status].label)}: </span>{title}</span>
				</li>
			))}
		</ol>
	</>;
}

export function HomeStudyPlan({ title, plan, planError, retryPlan }: {
	title: string;
	plan: HomePlanNode[] | null;
	planError: boolean;
	retryPlan: () => void;
}) {
	const t = useT();
	const [expanded, setExpanded] = useState(false);
	const bodyId = useId();
	const aside = useRef<HTMLElement>(null);
	useLayoutEffect(() => {
		if (expanded) aside.current?.scrollIntoView?.({ block: "nearest" });
	}, [expanded, plan, planError]);
	return (
		<aside ref={aside} aria-label={t("Study plan")} className="flex min-w-0 flex-col border-t border-border font-ui text-sm @min-[880px]:col-start-2 @min-[880px]:row-start-1 @min-[880px]:row-span-2 @min-[880px]:h-full @min-[880px]:min-h-0 @min-[880px]:w-[264px] @min-[880px]:border-t-0 @min-[880px]:border-l @min-[880px]:bg-(--lh-sidebar)">
			<h2 className="@min-[880px]:hidden">
				<Button type="button" variant="ghost" aria-expanded={expanded} aria-controls={bodyId}
					className="my-2 w-full justify-between font-semibold" onClick={() => setExpanded(open => !open)}>
					{t("Study plan")}
					<ChevronDownIcon aria-hidden="true" className={expanded ? "rotate-180" : undefined} />
				</Button>
			</h2>
			<div id={bodyId} className={`${expanded ? "block" : "hidden"} max-h-[35dvh] min-h-0 overflow-y-auto px-3 pb-4 @min-[880px]:block @min-[880px]:max-h-none @min-[880px]:px-[18px] @min-[880px]:pt-[22px]`}>
				{planError ? (
					<>
						<p role="alert" className="text-muted-foreground">{t("Couldn’t load the study plan.")}</p>
						<Button type="button" variant="outline" size="sm" className="mt-2" onClick={retryPlan}>{t("Retry")}</Button>
					</>
				) : plan === null ? (
					<p role="status" className="text-muted-foreground">{t("Loading study plan…")}</p>
				) : plan.length === 0 ? (
					<p className="text-muted-foreground">{t("No plan in this session yet.")}</p>
				) : (
					<PlanSteps title={title} plan={plan} />
				)}
			</div>
		</aside>
	);
}
