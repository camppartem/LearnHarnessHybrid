import assert from "node:assert/strict";
import { it, type TestContext } from "node:test";
import { parseHTML } from "linkedom";
import React, { act, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { GraphNodeSearch } from "../components/graph-node-search.tsx";
import { installModalDom } from "./modal-dom.ts";

const nodes = Array.from({ length: 1000 }, (_, i) => ({ id: "n" + i, name: "Node " + i }));

async function mount(t: TestContext, initialQuery = "") {
	const dom = parseHTML("<html><body><main></main></body></html>");
	Object.assign(globalThis, { window: dom.window, document: dom.document, IS_REACT_ACT_ENVIRONMENT: true });
	const restore = installModalDom(dom);
	const root = createRoot(document.querySelector("main")!);
	t.after(async () => {
		await act(async () => root.unmount());
		restore();
	});
	const picks: string[] = [];
	function Harness() {
		const [query, setQuery] = useState(initialQuery);
		const results = nodes.filter(node => node.name.startsWith(query));
		return <GraphNodeSearch query={query} onQuery={setQuery} searchInputRef={useRef(null)}
			nodes={results} noMatch={!results.length} onPick={id => picks.push(id)} />;
	}
	await act(async () => root.render(<Harness />));
	const input = document.querySelector<HTMLInputElement>('[role="combobox"]')!;
	assert.equal(input.getAttribute("aria-expanded"), "false");
	await act(async () => input.focus());
	async function key(key: string, isComposing = false) {
		const event = Object.assign(new dom.window.Event("keydown", { bubbles: true, cancelable: true }), { key, isComposing });
		await act(async () => { input.dispatchEvent(event); });
	}
	return { input, key, picks, dom };
}

it("retains the no-match message in server output", () => {
	const html = renderToStaticMarkup(<GraphNodeSearch query="missing" onQuery={() => {}} searchInputRef={{ current: null }}
		nodes={[]} noMatch onPick={() => {}} />);
	assert.match(html, /No matching nodes\./);
});

it("announces the filtered count and picks only a listed node with the keyboard", async t => {
	const { input, key, picks } = await mount(t, "Node 99");
	assert.equal(document.querySelector('[role="status"]')?.textContent, "11 nodes");
	await key("ArrowDown");
	const active = document.getElementById(input.getAttribute("aria-activedescendant")!);
	assert.equal(active?.textContent, "Node 99");
	assert.equal(active?.getAttribute("aria-selected"), "true");
	await key("ArrowDown");
	await key("Enter", true);
	assert.deepEqual(picks, []);
	await key("Enter");
	assert.deepEqual(picks, ["n990"]);
	assert.equal(input.getAttribute("aria-expanded"), "false");
});

it("limits DOM size and reaches the last result via keyboard or scrolling", async t => {
	const { input, key, picks, dom } = await mount(t);
	assert.ok(document.querySelectorAll('[role="option"]').length < 30);
	await key("Escape");
	await key("ArrowUp");
	assert.ok(document.querySelector<HTMLElement>('[role="listbox"]')!.scrollTop > 0);
	await key("Enter");
	assert.deepEqual(picks, ["n999"]);
	await act(async () => input.click());
	const list = document.getElementById(input.getAttribute("aria-controls")!)!;
	list.scrollTop = 32000;
	await act(async () => { list.dispatchEvent(new dom.window.Event("scroll")); });
	const last = list.querySelector<HTMLElement>('[aria-posinset="1000"]')!;
	assert.equal(last.getAttribute("aria-setsize"), "1000");
	await act(async () => last.click());
	assert.deepEqual(picks, ["n999", "n999"]);
});

it("dismisses without losing the query and restores the list on clear", async t => {
	const { input, key, picks } = await mount(t, "missing");
	assert.equal(document.querySelector('[role="status"]')?.textContent, "No matching nodes.");
	await key("Enter");
	await key("Escape");
	assert.equal(input.value, "missing");
	assert.equal(input.getAttribute("aria-expanded"), "false");
	assert.deepEqual(picks, []);
	await act(async () => document.querySelector<HTMLButtonElement>('[aria-label="Clear search"]')!.click());
	assert.equal(input.value, "");
	assert.equal(document.activeElement, input);
	assert.equal(document.querySelector('[role="status"]')?.textContent, "1000 nodes");
});
