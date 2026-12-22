"use client";

import { useEffect, useMemo, useReducer, useState } from "react";
import type { ChatListItem, PlanNodeStatus } from "@/src/core";

export type HomePlanNode = {
	id: string;
	title: string;
	status: PlanNodeStatus;
	summary?: string;
};

export function useHomeData(chats: readonly ChatListItem[] | null, active: boolean) {
	const lesson = chats?.find(chat => chat.kind === "teach" && chat.messageCount > 0) ?? null;
	const recent = chats?.filter(chat => chat.messageCount > 0 && chat.id !== lesson?.id).slice(0, 3) ?? [];
	const [attempt, retryPlan] = useReducer((n: number) => n + 1, 0);
	const id = active ? lesson?.id : undefined;
	const updatedAt = lesson?.updatedAt;
	// Match results to this exact request, even on a return to the same lesson.
	const request = useMemo(() => id ? { id, updatedAt, attempt } : null, [id, updatedAt, attempt]);
	const [result, setResult] = useState<{ request: typeof request; nodes: HomePlanNode[] | null } | null>(null);

	useEffect(() => {
		if (!request) return;
		const { id } = request;
		const controller = new AbortController();
		const { signal } = controller;
		async function load() {
			try {
				const response = await fetch(`/api/chats/${encodeURIComponent(id)}?view=plan`, { cache: "no-store", signal });
				if (!response.ok) throw new Error(`Plan request failed (${response.status})`);
				const { nodes } = await response.json();
				if (!Array.isArray(nodes)) throw new Error("Missing plan nodes");
				if (!signal.aborted) setResult({ request, nodes });
			} catch {
				if (!signal.aborted) setResult({ request, nodes: null });
			}
		}
		void load();
		return () => controller.abort();
	}, [request]);

	const current = result?.request === request ? result : null;
	return { lesson, recent, plan: current?.nodes ?? null, planError: current?.nodes === null, retryPlan };
}
