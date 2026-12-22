"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { ChatListItem } from "@/src/core";
import { useServerEvent, useServerResync } from "@/components/server-events";

type SessionList = {
	chats: ChatListItem[] | null;
	error: boolean;
	refresh: () => void;
	removeChats: (ids: ReadonlySet<string>) => void;
};

const SessionListContext = createContext<SessionList>({
	chats: null, error: false, refresh: () => {}, removeChats: () => {},
});

export function useSessionList() {
	return useContext(SessionListContext);
}

/** Unfiltered snapshot shared by Home and the sidebar, including when the sidebar is collapsed. */
export function SessionListProvider({ active, pathname, children }: { active: boolean; pathname: string; children: ReactNode }) {
	const [chats, setChats] = useState<ChatListItem[] | null>(null);
	const [error, setError] = useState(false);
	// Events during a read invalidate that response. Coalesce them into one
	// follow-up read so stale data cannot restore a deleted session.
	const reading = useRef(false);
	const invalidated = useRef(false);
	const removeChats = useCallback((ids: ReadonlySet<string>) => {
		if (reading.current) invalidated.current = true;
		setChats(prev => prev?.filter(chat => !ids.has(chat.id)) ?? null);
	}, []);

	const refresh = useCallback(async () => {
		if (reading.current) {
			invalidated.current = true;
			return;
		}
		reading.current = true;
		try {
			do {
				invalidated.current = false;
				try {
					const res = await fetch("/api/chats", { cache: "no-store" });
					if (!res.ok) throw new Error("Session list unavailable");
					const { chats } = await res.json() as { chats: ChatListItem[] };
					if (!Array.isArray(chats)) throw new Error("Invalid session list");
					if (!invalidated.current) {
						setChats(chats);
						setError(false);
					}
				} catch {
					setError(true);
					setChats(prev => prev ?? []);
				}
			} while (invalidated.current);
		} finally {
			reading.current = false;
		}
	}, []);

	/* Instant rename propagation (2026-09-17): the chat header's rename
	   commits dispatch lh:chat-renamed; patch the snapshot in place instead
	   of waiting for the 2.5s poll. */
	useEffect(() => {
		const onRenamed = (e: Event) => {
			if (reading.current) invalidated.current = true;
			const { id, title } = (e as CustomEvent<{ id: string; title: string }>).detail;
			setChats((prev) => (prev ? prev.map((c) => (c.id === id ? { ...c, title } : c)) : prev));
		};
		window.addEventListener("lh:chat-renamed", onRenamed);
		return () => window.removeEventListener("lh:chat-renamed", onRenamed);
	}, []);

	/* INSTANT TURN-STATE (owner, sidebar round 2026-10-02): the open
	   session broadcasts lh:turn-state the instant its turn starts
	   (submitted — the optimistic machine's own flip) and at settle —
	   busy mirrors the server's own definition (isTurnRunning), so the
	   patch is exact: spinner up the moment the action happens, cleared
	   and refetched once at settle (title/order move with turns). The
	   events channel is the backstop for everything only the server
	   knows: other windows, wake turns in unopened sessions. A start on
	   a chat not yet in the snapshot (a brand-new session) = one
	   immediate refresh instead of a patch. */
	const chatsRef = useRef(chats);
	chatsRef.current = chats;
	useEffect(() => {
		const onTurnState = (e: Event) => {
			const { id, running } = (e as CustomEvent<{ id: string; running: boolean }>).detail;
			if (running) {
				if (chatsRef.current?.some((c) => c.id === id)) {
					setChats((prev) => (prev ? prev.map((c) => (c.id === id ? { ...c, busy: true } : c)) : prev));
				} else {
					void refresh(); // the brand-new session: it isn't in the snapshot yet
				}
				return;
			}
			setChats((prev) => (prev ? prev.map((c) => (c.id === id ? { ...c, busy: false } : c)) : prev));
			void refresh(); // settle: the server snapshot is now truthful — land it now
		};
		window.addEventListener("lh:turn-state", onTurnState);
		return () => window.removeEventListener("lh:turn-state", onTurnState);
	}, [refresh]);

	/* PUSH (architecture S6, 2026-10-02): the 2.5s poll is RETIRED — the
	   last standing network poll in the app. List truth arrives as
	   events: chats-changed (create/rename/delete — the list-SHAPE
	   writes), and turn-started/turn-settled for EVERY chat (unfiltered:
	   any chat's turn flips busy/order/phase in this list). Announced
	   fetches ride the 250ms trailing debounce (the S4/S5 law); resync
	   (reconnect / dev-restart) is immediate. lh:turn-state +
	   lh:chat-renamed stay for same-tab INSTANTS — local beats any
	   round-trip. */
	const eventDebounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
	const scheduleEventRefresh = () => {
		if (eventDebounceRef.current) clearTimeout(eventDebounceRef.current);
		eventDebounceRef.current = setTimeout(() => {
			eventDebounceRef.current = undefined;
			void refresh();
		}, 250);
	};
	useServerEvent("chats-changed", scheduleEventRefresh);
	useServerEvent("turn-started", scheduleEventRefresh);
	useServerEvent("turn-settled", scheduleEventRefresh);
	useServerEvent("compaction-changed", scheduleEventRefresh);
	useServerResync(() => void refresh());
	useEffect(
		() => () => {
			if (eventDebounceRef.current) clearTimeout(eventDebounceRef.current);
		},
		[],
	);

	useEffect(() => {
		if (active) void refresh();
	}, [active, pathname, refresh]);

	return <SessionListContext.Provider value={{ chats, error, refresh, removeChats }}>{children}</SessionListContext.Provider>;
}
