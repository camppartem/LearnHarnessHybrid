import React, { act } from "react";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { parseHTML } from "linkedom";
import {
	DEFAULT_THEME,
	FACTORY_SETTINGS,
	isTranscriptMaxWidth,
	resolveSettings,
	sanitizeUserSettings,
	type AppearanceSettings,
} from "../src/core/index.ts";
import { parseAppearanceSettingsBody } from "../src/server/settings-body.ts";
import { AppearanceProvider, appearanceVars, resolveAppearance, useAppearance } from "../components/settings/appearance.tsx";
import { AppearanceSection, transcriptWidthLabel } from "../components/settings/appearance-section.tsx";
import { InteractionLayersProvider } from "../components/interaction-layers.tsx";

(globalThis as Record<string, unknown>).React = React;

it("the default centers 768px of text inside a 50rem width with adaptive questions on", () => {
	assert.equal(FACTORY_SETTINGS.appearance.transcriptMaxWidth, 50);
	assert.equal(FACTORY_SETTINGS.appearance.adaptiveQuestions, true);
	for (const appearance of [undefined, {}, { proseFontSize: 20 }]) {
		const resolved = resolveSettings({ version: 1, appearance }).appearance;
		assert.equal(resolved.transcriptMaxWidth, 50);
		assert.equal(resolved.adaptiveQuestions, true);
		assert.equal(resolveAppearance(appearance).transcriptMaxWidth, 50);
		assert.equal(resolveAppearance(appearance).adaptiveQuestions, true);
	}
});

it("even rem widths and explicit Full round-trip through parse, sanitize and resolution", () => {
	for (const width of [46, 48, 50, 80, 118, 120, "full"] as const) {
		assert.equal(isTranscriptMaxWidth(width), true, String(width));
		const appearance = { transcriptMaxWidth: width, adaptiveQuestions: false };
		const parsed = parseAppearanceSettingsBody(appearance);
		assert.ok(parsed.ok);
		assert.deepEqual(parsed.settings, appearance);
		const record = sanitizeUserSettings({ version: 1, appearance });
		assert.deepEqual(record?.appearance, appearance);
		const expected = width === "full" ? null : width;
		assert.equal(resolveSettings(record).appearance.transcriptMaxWidth, expected);
		assert.equal(resolveAppearance(record?.appearance).transcriptMaxWidth, expected);
		assert.equal(resolveSettings(record).appearance.adaptiveQuestions, false);
	}
});

it("invalid widths and toggles are rejected on save and fall back to defaults on read", () => {
	for (const value of [44, 47, 122, 64.5, 0, -46, null, "80", "Full", [], {}, Number.NaN, Infinity]) {
		assert.equal(isTranscriptMaxWidth(value), false, String(value));
		const parsed = parseAppearanceSettingsBody({ transcriptMaxWidth: value });
		assert.equal(parsed.ok, false, JSON.stringify(value));
		const record = sanitizeUserSettings({ version: 1, appearance: { transcriptMaxWidth: value, proseFontSize: 20 } });
		assert.deepEqual(record?.appearance, { proseFontSize: 20 });
		assert.equal(resolveSettings(record).appearance.transcriptMaxWidth, 50);
	}
	for (const value of [null, "true", 0, 1]) {
		assert.equal(parseAppearanceSettingsBody({ adaptiveQuestions: value }).ok, false, JSON.stringify(value));
		const record = sanitizeUserSettings({ version: 1, appearance: { adaptiveQuestions: value } });
		assert.equal(resolveSettings(record).appearance.adaptiveQuestions, true);
	}
});

it("the appearance mapping sets the transcript variable only when capped", () => {
	const full = appearanceVars(resolveAppearance({ transcriptMaxWidth: "full" }), DEFAULT_THEME);
	assert.equal("--lh-transcript-max" in full, false);
	const defaults = appearanceVars(resolveAppearance(undefined), DEFAULT_THEME);
	assert.deepEqual(defaults, { ...full, "--lh-transcript-max": "50rem" });
	const capped = appearanceVars(resolveAppearance({ transcriptMaxWidth: 64 }), DEFAULT_THEME);
	assert.deepEqual(capped, { ...full, "--lh-transcript-max": "64rem" });
	// The adaptive toggle is behavior, not a stylesheet variable.
	assert.deepEqual(appearanceVars(resolveAppearance({ adaptiveQuestions: false }), DEFAULT_THEME), defaults);
});

it("the transcript column respects the width variable and expands when Full unsets it", () => {
	const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
	assert.match(css, /\.lh-transcript-column \{\s*max-width: calc\(var\(--lh-transcript-max\) \+ 1rem\);\s*\}/);
	const chat = readFileSync(new URL("../components/chat.tsx", import.meta.url), "utf8");
	assert.match(chat, /const COLUMN = "lh-transcript-column mx-auto w-full px-6";/);
	assert.match(chat, /const DOCK = "mx-auto w-full max-w-\[46rem\] px-4";/);
});

it("session inline code, math and glued punctuation share a bounded box, except in the single-line preview", () => {
	const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
	const selector = '[data-session-surface] :is([data-streamdown="inline-code"], :not(.katex-display) > .katex, .lh-nobreak):not(:where([data-question-preview] *))';
	const start = css.indexOf(`${selector} {`);
	assert.notEqual(start, -1, "the shared rule is session-only and excludes the preview");
	const rule = css.slice(start + selector.length).split("}")[0]!;
	for (const decl of ["display: inline-block", "max-width: 100%", "baseline-source: first"]) assert.ok(rule.includes(decl), decl);
	assert.doesNotMatch(rule, /overflow-[xy]:/);
	assert.match(css, /\[data-streamdown="inline-code"\]:not\(:where\(\[data-question-preview\] \*\)\) \{\s*white-space: pre-wrap;\s*overflow-wrap: anywhere;/);
	assert.match(css, /\.katex:not\(:where\(\[data-question-preview\] \*\)\) \{[^}]*white-space: normal;\s*overflow-wrap: normal;/);
	assert.match(css, /\.katex-display \{\s*overflow-x: auto;/);
	const chat = readFileSync(new URL("../components/chat.tsx", import.meta.url), "utf8");
	assert.match(chat, /<div\b[^>]*data-session-surface=""[^>]*className="[^"\n]*\bh-dvh\b[^"\n]*">/);
});

it("labels: px at 16px per rem, or Full", () => {
	assert.equal(transcriptWidthLabel(null), "Full");
	assert.equal(transcriptWidthLabel(46), "736px");
	assert.equal(transcriptWidthLabel(120), "1920px");
});

it("the slider commits Full and explicit widths on release and preserves other settings", async () => {
	const dom = parseHTML(`<!doctype html><html><body><div id="root"></div></body></html>`);
	const { document } = dom;
	const previous = new Map<string, PropertyDescriptor | undefined>();
	const globals = globalThis as Record<string, unknown>;
	for (const [key, value] of Object.entries({
		window: dom.window, document: dom.document, HTMLElement: dom.window.HTMLElement,
		IS_REACT_ACT_ENVIRONMENT: true,
		fetch: async () => Response.json({ themes: [DEFAULT_THEME] }),
	})) {
		previous.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
		Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
	}
	const { createRoot } = await import("react-dom/client");
	const root = createRoot(document.getElementById("root")!);
	const writes: AppearanceSettings[] = [];
	function Panel() {
		const { delta, onAppearanceChange } = useAppearance();
		return <AppearanceSection appearance={delta} onSectionChange={next => { writes.push(next); onAppearanceChange(next); return true; }} />;
	}
	const slider = () => document.querySelector<HTMLInputElement>('[data-testid="input-transcript-width"]')!;
	const label = () => document.querySelector('[data-testid="transcript-width-value"]')!.textContent;
	const release = async (value: number) => {
		await act(async () => {
			slider().value = String(value);
			slider().dispatchEvent(new dom.window.Event("change", { bubbles: true }));
		});
	};
	const toggle = () => document.querySelector<HTMLButtonElement>('[role="switch"][aria-label="Adapt question layout"]')!;
	try {
		await act(async () => root.render(<InteractionLayersProvider><AppearanceProvider initialAppearance={{ proseFontSize: 20 }} initialTheme={DEFAULT_THEME}><Panel /></AppearanceProvider></InteractionLayersProvider>));
		assert.equal(slider().getAttribute("min"), "46");
		assert.equal(slider().getAttribute("max"), "122", "one step past 120rem is Full");
		assert.equal(slider().getAttribute("step"), "2");
		assert.equal(label(), "800px");
		assert.equal(slider().value, "50");
		await release(64);
		assert.deepEqual(writes.at(-1), { proseFontSize: 20, transcriptMaxWidth: 64 });
		assert.equal(document.documentElement.style.getPropertyValue("--lh-transcript-max"), "64rem");
		assert.equal(label(), "1024px");
		await release(122);
		assert.deepEqual(writes.at(-1), { proseFontSize: 20, transcriptMaxWidth: "full" });
		assert.equal(document.documentElement.style.getPropertyValue("--lh-transcript-max"), "", "the stale cap is removed");
		assert.equal(label(), "Full");
		assert.equal(toggle().getAttribute("aria-checked"), "true");
		await act(async () => toggle().click());
		assert.equal(writes.at(-1)?.adaptiveQuestions, false);
		assert.equal(writes.at(-1)?.transcriptMaxWidth, "full");
		assert.equal(toggle().getAttribute("aria-checked"), "false");
		await release(50);
		assert.deepEqual(writes.at(-1), { proseFontSize: 20, adaptiveQuestions: false, transcriptMaxWidth: 50 });
		assert.equal(document.documentElement.style.getPropertyValue("--lh-transcript-max"), "50rem");
		assert.equal(label(), "800px");
	} finally {
		await act(async () => root.unmount());
		for (const [key, descriptor] of previous) {
			if (descriptor) Object.defineProperty(globalThis, key, descriptor);
			else delete globals[key];
		}
	}
});
