"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import type { GraphSnapshot } from "@/src/core";

type PickedNode = Pick<GraphSnapshot["propositions"][number], "id" | "name" | "statement">;

/** Home and new drafts have no live canvas. Read only on demand, and
 * never reopen a closed picker when a background refresh lands. */
export function useDraftGraphPicker(liveCanvas = false) {
	const pathname = usePathname();
	const [picks, setPicks] = useState<PickedNode[]>([]);
	const picksRef = useRef<PickedNode[]>([]);
	const applyPicks = useCallback((next: PickedNode[]) => {
		picksRef.current = next;
		setPicks(next);
	}, []);
	const [open, setOpen] = useState(false);
	const [snapshot, setSnapshot] = useState<GraphSnapshot | null>(null);
	const [error, setError] = useState(false);
	const pending = useRef<{ controller: AbortController; show: boolean } | null>(null);
	const refresh = useCallback(async (show: boolean) => {
		pending.current?.controller.abort();
		const request = new AbortController();
		pending.current = { controller: request, show };
		setError(false);
		try {
			const response = await fetch("/api/graph", { signal: request.signal });
			if (!response.ok) throw new Error("Could not load graph");
			const data: GraphSnapshot = await response.json();
			if (request.signal.aborted) return;
			const available = new Set(data.propositions.map(node => node.id));
			const kept = picksRef.current.filter(node => available.has(node.id));
			if (kept.length !== picksRef.current.length) applyPicks(kept);
			setSnapshot(data);
			if (show) setOpen(true);
		} catch {
			if (!request.signal.aborted) {
				setOpen(false);
				setError(true);
			}
		} finally {
			if (pending.current?.controller === request) pending.current = null;
		}
	}, [applyPicks]);

	useEffect(() => () => {
		pending.current?.controller.abort();
		pending.current = null;
	}, [pathname]);
	useEffect(() => {
		if (liveCanvas) return;
		const onRevision = () => {
			if (open || pending.current || picksRef.current.length) void refresh(pending.current?.show ?? false);
		};
		window.addEventListener("lh:graph-revision", onRevision);
		return () => window.removeEventListener("lh:graph-revision", onRevision);
	}, [open, liveCanvas, refresh]);

	return { picks, picksRef, applyPicks, open, setOpen, snapshot, error,
		openPicker: () => liveCanvas ? setOpen(true) : void refresh(true) };
}
