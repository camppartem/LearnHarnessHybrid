"use client";

import { useT } from "@/components/i18n";
import { useId, type ReactNode, type RefObject } from "react";
import Link from "next/link";
import { ArrowRightIcon, BookOpenIcon, ChevronRightIcon, DumbbellIcon } from "lucide-react";
import type { ChatListItem, PluginSurfaceTarget } from "@/src/core";
import { cn } from "@/lib/utils";
import { useHomeData, type HomePlanNode } from "./home-data";
import { HomeStudyPlan } from "./home-study-plan";
import { SurfaceRegion } from "./plugin-surfaces";
import { RightPanelRevealButton } from "./right-panel";
import { useSessionList } from "./session-list";
import { timeAgo } from "./sidebar";
import { TopBar, TOP_BAR_TITLE } from "./top-bar";
import { Button } from "./ui/button";

// The wireframe follows the Hybrid reference. One path for the mesh keeps
// the illustration independent of the canvas and data on the Graph page.
function project(x: number, y: number): [number, number] {
	return [300 + x * 191 + y * 94, 171 + y * 44 - x * 12 - 85 * x * x - 23 * y * y + 14 * Math.sin(4 * x - 1.6 * y)];
}
const mesh = Array.from({ length: 33 }, (_, i) => {
	const v = i / 16 - 1;
	return [true, false].map(across => Array.from({ length: 49 }, (_, j) => {
		const u = j / 24 - 1;
		const [x, y] = across ? project(u, v) : project(v, u);
		return (j ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
	}).join("")).join("");
}).join("");
const path: [number, number][] = [[-.99, -.75], [-.81, -.61], [-.62, -.48], [-.46, -.35], [-.30, -.20], [-.16, -.1], [0, 0], [.10, .09]];
const descent = path.map(([x, y]) => project(x, y));

function LearningCurve() {
	const pattern = useId();
	return (
		<svg viewBox="0 0 600 218" aria-hidden="true" data-testid="learning-curve"
			className="mx-auto block w-full max-h-[24dvh] max-w-[600px] text-foreground [mask-image:linear-gradient(90deg,transparent,black_7%,black_93%,transparent)]">
			<defs>
				<pattern id={pattern} width="18" height="18" patternUnits="userSpaceOnUse">
					<circle cx="9" cy="9" r="0.85" fill="currentColor" opacity=".17" />
				</pattern>
			</defs>
			<rect width="600" height="218" fill={`url(#${pattern})`} />
			<path d={mesh} fill="none" stroke="currentColor" strokeWidth=".8" opacity=".36" />
			<g className="text-(--lh-accent)" style={{ filter: "drop-shadow(0 0 5px currentColor)" }}>
				<polyline points={descent.map(point => point.join(",")).join(" ")} fill="none" stroke="currentColor" strokeWidth="2.5" />
				{descent.map(([cx, cy], i) => <circle key={i} cx={cx} cy={cy} r={i === descent.length - 1 ? 6 : 3.5}
					fill="var(--background)" stroke="currentColor" strokeWidth={i === descent.length - 1 ? 4 : 2.5} />)}
			</g>
		</svg>
	);
}

function LessonPosition({ lesson, plan }: { lesson: ChatListItem; plan: HomePlanNode[] | null }) {
	const t = useT();
	const index = plan?.findIndex(node => node.status === "current") ?? -1;
	if (plan && index >= 0) return <>{t("Step {step} of {total}", { step: index + 1, total: plan.length })} <span className="mx-1.5">·</span> {plan[index]!.title}</>;
	if (lesson.pendingQuestion) return <>{t("Waiting for your answer")}</>;
	if (lesson.busy) return <>{t("Lesson in progress")}</>;
	return <>{t("Last updated {time}", { time: timeAgo(lesson.updatedAt, undefined, t) })}</>;
}

export function LessonOverview({ lesson, plan, onPractice, disabled }: {
	lesson: ChatListItem;
	plan: HomePlanNode[] | null;
	onPractice: (title: string) => void;
	disabled: boolean;
}) {
	const t = useT();
	return (
		<section className="mt-4">
			<div className="flex items-center gap-2 text-sm font-medium text-(--lh-accent-text)">
				<span className="size-1.5 rounded-full bg-current" />{t("Continue learning")}
			</div>
			<h1 className="mt-1.5 line-clamp-3 text-[clamp(26px,4cqw,36px)] leading-tight font-semibold tracking-[-.04em] wrap-anywhere" title={lesson.title}>{lesson.title}</h1>
			<p className="mt-1 text-[15px] leading-6 wrap-anywhere text-muted-foreground"><LessonPosition lesson={lesson} plan={plan} /></p>
			<div className="mt-5 flex flex-wrap gap-2.5">
				<Button asChild className="gap-4 bg-(--lh-accent) text-(--lh-on-accent) hover:bg-(--lh-accent) hover:shadow-sm hover:underline">
					<Link href={`/chat/${encodeURIComponent(lesson.id)}`} prefetch={false} data-testid="home-resume">{t("Resume")} <ArrowRightIcon aria-hidden="true" /></Link>
				</Button>
				<Button variant="outline" type="button" className="border-foreground/15" data-testid="home-practice-topic"
					disabled={disabled} onClick={() => onPractice(lesson.title)}>{t("Practice topic")}</Button>
			</div>
		</section>
	);
}

export function RecentSessions({ sessions }: { sessions: ChatListItem[] }) {
	const t = useT();
	if (!sessions.length) return null;
	return (
		<section className="mt-6 border-t pt-3" data-testid="home-recent">
			<h2 className="mb-1.5 text-base font-semibold">{t("Recent sessions")}</h2>
			{sessions.map(session => {
				const practice = session.kind === "practice";
				const Icon = practice ? DumbbellIcon : BookOpenIcon;
				return (
					<Link key={session.id} href={`/chat/${encodeURIComponent(session.id)}`} prefetch={false}
						className="group -mx-2 flex min-h-9 items-center gap-3 rounded-sm px-2 text-sm hover:bg-accent">
						<Icon className="size-4 shrink-0 text-muted-foreground" aria-label={practice ? t("Practice") : t("Lesson")} />
						<span className="flex-1 truncate" title={session.title}>{session.title}</span>
						<time className="shrink-0 text-xs text-muted-foreground" dateTime={session.updatedAt}>{timeAgo(session.updatedAt, undefined, t)}</time>
						<ChevronRightIcon aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground group-hover:text-foreground" />
					</Link>
				);
			})}
		</section>
	);
}

export function HomeDashboard({ active, bodyRef, target, composer, picker, onPractice, disabled }: {
	active: boolean;
	bodyRef: RefObject<HTMLDivElement | null>;
	target?: PluginSurfaceTarget;
	composer: ReactNode;
	picker: ReactNode;
	onPractice: (title: string) => void;
	disabled: boolean;
}) {
	const t = useT();
	const { chats, error, refresh } = useSessionList();
	const { lesson, recent, plan, ...planState } = useHomeData(chats, active);
	const firstRun = chats && !lesson && !recent.length;
	return (
		<div className="@container flex min-w-0 flex-1 flex-col">
			<div className="flex shrink-0">
				<div className="min-w-0 flex-1">
					<TopBar companionReveal={<RightPanelRevealButton target={target} />}>
						<span className={cn(TOP_BAR_TITLE, "ml-1")}>{t("Home")}</span>
						<div className="min-w-0 flex-1" />
					</TopBar>
				</div>
				{lesson && <div className="hidden w-[264px] shrink-0 border-l bg-(--lh-sidebar) @min-[880px]:block">
					<TopBar sidebarToggle={false}>
						<h2 className="ml-1.5 flex h-full min-w-0 items-center border-b-2 border-(--lh-accent) text-sm font-semibold">
							<span className="truncate">{t("Study plan")}</span>
						</h2>
					</TopBar>
				</div>}
			</div>
			<div ref={bodyRef} data-page-main-body="" className="relative flex min-h-0 min-w-0 flex-1">
				<main data-testid="home-dashboard" className={cn(
					"grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)_auto]",
					lesson && "@min-[880px]:grid-cols-[minmax(0,1fr)_264px]",
				)}>
					<div className="col-start-1 row-start-1 min-h-0 overflow-y-auto @min-[880px]:contents">
						<div className={cn("col-start-1 row-start-1 min-w-0 @min-[880px]:overflow-y-auto", firstRun && "flex min-h-full flex-col")}>
							<div className={cn("mx-auto w-full max-w-[672px] px-5 pt-4 pb-4 @min-[600px]:px-9", firstRun && "my-auto text-center")}>
								<LearningCurve />
								{error && <div role="alert" className="mt-4 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
									{t("Couldn’t refresh sessions.")}<Button variant="outline" size="sm" onClick={refresh}>{t("Retry")}</Button>
								</div>}
								{lesson ? <LessonOverview lesson={lesson} plan={plan} onPractice={onPractice} disabled={disabled} />
									: chats === null ? <p role="status" className="mt-4 text-muted-foreground">{t("Loading sessions…")}</p>
									: !error && <section className="mt-4">
										<h1 className="text-3xl font-semibold tracking-tight">{t("Start your first lesson")}</h1>
										<p className="mt-2 text-[15px] text-muted-foreground">{t("Enter a topic or a question below to get started.")}</p>
									</section>}
								<RecentSessions sessions={recent} />
							</div>
						</div>
						{lesson && <HomeStudyPlan key={lesson.id} title={lesson.title} plan={plan} {...planState} />}
					</div>
					<div className="col-start-1 row-start-2 min-w-0 pt-2">{composer}</div>
				</main>
				<SurfaceRegion target={target}>{picker}</SurfaceRegion>
			</div>
		</div>
	);
}
