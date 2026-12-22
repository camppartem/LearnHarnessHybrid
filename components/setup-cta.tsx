"use client";
/** Show provider setup before model selection when no provider is
 * connected. Both actions open SetupDialog at the appropriate step. */

import { useT } from "@/components/i18n";
import { useEffect, useState } from "react";
import { ANTIGRAVITY_PROVIDER, CUSTOM_PROVIDER, MODEL_SLOTS, type AuthKeyStatus, type ModelCatalogHttpResponse, type ModelCatalogResponse } from "@/src/core";
import { classifyKeys, type ProviderKeyInfo } from "@/components/settings/keys-section";
import { Button } from "@/components/ui/button";
import { useModelCatalog } from "@/components/model-catalog";

/** Pure: does a MODEL-PROVIDER key exist among the statuses? Reuses
 *  classifyKeys (the keys section's own classification — no drift):
 *  a status whose id is a provider env-var (or the pre-interlude
 *  fallback shape) with present=true counts, present or file-sourced,
 *  env-owned included (env wins but it EXISTS). Exported for pins. */
export function hasProviderKey(
	statuses: readonly AuthKeyStatus[],
	providers: readonly ProviderKeyInfo[] | undefined,
): boolean {
	// A stored custom-endpoint key counts too: classifyKeys drops it from
	// providerRows (it has its own dedicated row), but a connected custom
	// endpoint IS a way to run inference, so it clears the zero-keys gate.
	return (
		classifyKeys(statuses, providers).providerRows.some((s) => s.present) ||
		statuses.some((s) => s.id === CUSTOM_PROVIDER.envVar && s.present)
	);
}

/** Completeness is saved identity, not current provider availability. */
export function savedSlotsConfigured(slots: ModelCatalogResponse["slots"] | undefined): boolean {
	return MODEL_SLOTS.every((slot) => !!slots?.[slot]?.model);
}

/** Keep the last known completeness during connection invalidation, but
 * follow ordinary slot repairs as soon as their shared snapshot arrives. */
export function useModelSetup(initialConfigured: boolean) {
	const { catalog } = useModelCatalog();
	const [lastConfigured, setLastConfigured] = useState(initialConfigured);
	const configured = catalog ? savedSlotsConfigured(catalog.slots) : lastConfigured;
	useEffect(() => { if (catalog) setLastConfigured(savedSlotsConfigured(catalog.slots)); }, [catalog]);
	return { catalog, configured, zeroKeys: catalog ? !catalog.antigravityDiscoveryNeeded && !catalog.providers.some((p) => p.keyPresent) : false };
}

/** A known unavailable route needs an explicit replacement, never an
 * automatic provider/model substitution. Unknown metadata defers to the
 * server's admission gate instead of declaring a route disconnected. */
export function selectedModelUnavailable(catalog: ModelCatalogHttpResponse | undefined, selected: string | undefined): boolean {
	if (catalog?.antigravityDiscoveryNeeded && selected?.startsWith(`${ANTIGRAVITY_PROVIDER}:`)) return false;
	return !!catalog && !!selected && !catalog.models.some((m) => `${m.provider}:${m.id}` === selected);
}

/** Reuse the ordinary control (also opened by the existing keyboard action). */
export function openModelPicker(): void {
	window.dispatchEvent(new CustomEvent("lh:kbd-open-model-picker"));
}

/** The zero-keys truth for the calling page: TRUE only after a
 *  successful read says no provider key exists (pending and failed
 *  reads render nothing — the pill must never flash on a gap, and a
 *  failed read claiming "zero keys" would be a lie the CTA flow then
 *  leans on). Re-reads on the keys signal. */
export function useZeroKeys(): boolean {
	const { catalog } = useModelCatalog();
	return catalog ? !catalog.antigravityDiscoveryNeeded && !catalog.providers.some((provider) => provider.keyPresent) : false;
}

type SetupButtonProps = { onOpen: () => void; inline?: boolean; connect: boolean };

export function ModelSetupButton({ onOpen, inline = false, connect }: SetupButtonProps) {
	const t = useT();
	const button = (
		<Button
			type="button"
			data-testid={connect ? "setup-cta-keys" : "setup-cta"}
			onClick={onOpen}
			aria-haspopup="dialog"
			className="h-auto min-h-9 max-w-full shrink px-3.5 font-ui whitespace-normal"
		>
			{connect ? t("Connect a provider") : t("Set up your models")}
		</Button>
	);
	return inline ? button : <div className="pointer-events-auto mb-2 flex justify-center">{button}</div>;
}

/** Pure: the strong slot is pinned to a provider whose key is GONE (owner
 *  interlude, 2026-09-25 — the original deleted-key scenario). The catalog
 *  already knows both halves: slots.strong is the resolved pin, providers[]
 *  lists only PRESENT-key providers (keyless ones are absent, the same
 *  discipline as the search engines). False when the strong slot is unset
 *  (the models guard owns that case — this check only runs when slots ARE
 *  configured) or the catalog hasn't loaded (the server gate remains the
 *  belt). Exported for pins. */
export function strongKeyless(catalog: ModelCatalogHttpResponse | undefined): boolean {
	const strong = catalog?.slots.strong;
	if (!strong || (catalog?.antigravityDiscoveryNeeded && strong.model.provider === ANTIGRAVITY_PROVIDER)) return false;
	return !catalog.providers.some((p) => p.id === strong.model.provider && p.keyPresent);
}

/** The strong-slot keyless truth for the PRE-SEND guard (home / /chat/new):
 *  the catalog seam with re-reads on BOTH signals that can flip it — "keys"
 *  (a provider key saved or deleted) and "models" (the strong slot
 *  re-pinned). Live-updates with the page, never mid-send. */
export function useStrongKeyless(): boolean {
	const { catalog } = useModelCatalog();
	return strongKeyless(catalog);
}
