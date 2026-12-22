"use client";

import { useT } from "@/components/i18n";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useBackdropDismiss } from "@/components/backdrop-dismiss";
import { INTERACTION_LAYER_Z_BASE } from "@/components/host-dialog";
import { useInteractionLayer, useInteractionLayers } from "@/components/interaction-layers";

export const DEFAULT_SIDEBAR_WIDTH = 244;
const MIN_WIDTH = 216;
const MAX_WIDTH = 400;
const MAIN_MIN_WIDTH = 640;
export const WEB_SIDEBAR_AUTOCLOSE = MAIN_MIN_WIDTH + DEFAULT_SIDEBAR_WIDTH;

export function sidebarWidth(desired: number, viewport = Infinity) {
	const max = Math.min(MAX_WIDTH, viewport - MAIN_MIN_WIDTH);
	return Math.max(MIN_WIDTH, Math.min(Math.round(desired), max));
}

/** Keep pointer movement local to the frame. Only committed changes reach
 * the layout preference, and a temporary viewport clamp never replaces it. */
export function SidebarFrame({ children, open, overlay, viewport, preferredWidth, onResize, onDismiss }: {
	children: ReactNode;
	open: boolean;
	overlay: boolean;
	viewport: number;
	preferredWidth: number;
	onResize: (width: number) => void;
	onDismiss: () => void;
}) {
	const t = useT();
	const panel = useRef<HTMLElement>(null);
	const interactions = useInteractionLayers();
	const floating = open && overlay;
	const layer = useInteractionLayer({
		kind: "view", enabled: floating, rootRef: panel,
		onClose: () => { onDismiss(); return "closed"; },
	});
	const backdrop = useBackdropDismiss(() => {
		if (layer.isTop) interactions.requestClose(layer.id, "backdrop");
	});
	const drag = useRef<{ pointer: number; x: number; initial: number; current: number } | null>(null);
	const [preview, setPreview] = useState<number | null>(null);
	useLayoutEffect(() => {
		if (floating && !interactions.getActiveModal()) panel.current?.focus({ preventScroll: true });
		// Collapsing mid-drag removes the handle before lostpointercapture.
		if (!open || overlay) {
			drag.current = null;
			setPreview(null);
		}
	}, [floating, interactions, open, overlay]);
	const width = overlay ? Math.min(viewport, preferredWidth) : sidebarWidth(preview ?? preferredWidth, viewport);
	const finish = (pointer: number) => {
		const start = drag.current;
		if (start?.pointer !== pointer) return;
		drag.current = null;
		setPreview(null);
		if (start.current !== start.initial) onResize(start.current);
	};

	return (
		<>
			{floating && <div
				data-testid="sidebar-backdrop"
				aria-hidden="true"
				className="fixed inset-0 touch-none bg-black/55 backdrop-blur-sm"
				style={{ zIndex: INTERACTION_LAYER_Z_BASE + layer.order }}
				{...backdrop}
			/>}
			<aside
				ref={panel}
				tabIndex={-1}
				aria-label={t("Sessions")}
				aria-hidden={!open}
				inert={!open}
				className={cn("shrink-0 bg-(--lh-sidebar) font-ui text-sm [--accent:color-mix(in_srgb,var(--foreground)_6%,transparent)]", preview === null && "sidebar-motion duration-200",
					overlay ? "fixed inset-y-0 left-0" : "relative", floating && "shadow-xl")}
				style={{ width: open ? width : 0, zIndex: floating ? INTERACTION_LAYER_Z_BASE + layer.order : undefined }}
			>
				<div className="h-full overflow-hidden">
					<div className="flex h-full flex-col overflow-y-auto border-r" style={{ width }}>
						{children}
					</div>
				</div>
				{open && !overlay && <div
					role="separator" aria-label={t("Resize sidebar")} aria-orientation="vertical" tabIndex={0}
					aria-valuemin={MIN_WIDTH} aria-valuemax={sidebarWidth(MAX_WIDTH, viewport)} aria-valuenow={width}
					className="lh-no-drag absolute inset-y-0 -right-1 z-20 w-2 touch-none cursor-col-resize select-none after:absolute after:inset-y-0 after:left-0.5 after:w-0.5 hover:after:bg-(--lh-accent) focus-visible:after:bg-(--lh-accent) active:after:bg-(--lh-accent)"
					onPointerDown={event => {
						if (event.button !== 0 || drag.current) return;
						event.preventDefault();
						event.currentTarget.focus({ preventScroll: true });
						event.currentTarget.setPointerCapture(event.pointerId);
						drag.current = { pointer: event.pointerId, x: event.clientX, initial: width, current: width };
						setPreview(width);
					}}
					onPointerMove={event => {
						const start = drag.current;
						if (start?.pointer !== event.pointerId) return;
						start.current = sidebarWidth(start.initial + event.clientX - start.x, viewport);
						setPreview(start.current);
					}}
					onPointerUp={event => finish(event.pointerId)}
					onPointerCancel={event => finish(event.pointerId)}
					onLostPointerCapture={event => finish(event.pointerId)}
					onKeyDown={event => {
						if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
						event.preventDefault();
						event.stopPropagation();
						const next = sidebarWidth(width + (event.key === "ArrowLeft" ? -16 : 16), viewport);
						if (next !== width) onResize(next);
					}}
				/>}
			</aside>
		</>
	);
}
