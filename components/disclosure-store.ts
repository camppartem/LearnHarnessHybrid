"use client";

/**
 * One open/closed store for every collapsible kind in DISCLOSURES (your
 * thinking, Why, agent thinking). Each block starts at its kind's
 * Appearance "Start expanded" setting or its own open default (quiz
 * feedback after a miss). A click toggles just that block.
 * A keyboard toggle sets every block of the kind, mounted now or later,
 * for this page load only: nothing persists, so a reload returns to the
 * setting. A changed setting replaces any keyboard set for its kind.
 */

import { useEffect, useState } from "react";
import { DISCLOSURE_KINDS, type DisclosureKind } from "@/src/core";
import { useAppearance } from "@/components/settings/appearance";

type Listener = (open: boolean) => void;

const keyboardSets: Partial<Record<DisclosureKind, boolean>> = {};
const listeners = Object.fromEntries(
	DISCLOSURE_KINDS.map((kind) => [kind, new Set<Listener>()]),
) as Record<DisclosureKind, Set<Listener>>;

function setAll(kind: DisclosureKind, open: boolean) {
	for (const listener of listeners[kind]) listener(open);
}

/** Where every block of the kind stands: the last keyboard set, else the setting. */
export function kindOpen(kind: DisclosureKind, expandByDefault: boolean): boolean {
	return keyboardSets[kind] ?? expandByDefault;
}

export function toggleAllDisclosures(kind: DisclosureKind, expandByDefault: boolean): void {
	const open = !kindOpen(kind, expandByDefault);
	keyboardSets[kind] = open;
	setAll(kind, open);
}

export function applyExpandByDefault(kind: DisclosureKind, open: boolean): void {
	delete keyboardSets[kind];
	setAll(kind, open);
}

export function useDisclosure(kind: DisclosureKind, initiallyOpen = false) {
	const expandByDefault = useAppearance().appearance.expandByDefault[kind];
	const [open, setOpen] = useState(() => kindOpen(kind, initiallyOpen || expandByDefault));
	useEffect(() => {
		const subscribed = listeners[kind];
		// A settings change clears the keyboard override and restores each
		// card's default. An explicit keyboard collapse also closes mistakes.
		const update = (value: boolean) => setOpen(kindOpen(kind, initiallyOpen || value));
		subscribed.add(update);
		// A keyboard set that landed between this block's render and its
		// subscription would otherwise be missed.
		const set = keyboardSets[kind];
		if (set !== undefined) setOpen(set);
		return () => {
			subscribed.delete(update);
		};
	}, [kind, initiallyOpen]);
	return [open, setOpen] as const;
}
