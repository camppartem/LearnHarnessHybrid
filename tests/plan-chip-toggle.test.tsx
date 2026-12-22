import React, { act } from "react";
(globalThis as Record<string, unknown>).React = React;
import assert from "node:assert/strict";
import test from "node:test";
import { Chat } from "../components/chat.tsx";
import { PlanPopup } from "../components/plan-block.tsx";
import type { PlanTree } from "../src/core/contracts.ts";
import { newAnswerResult, type LhMessage } from "../src/core/native-messages.ts";
import { planBlocksFor } from "../src/core/plan-blocks.ts";
import { mountPluginChrome } from "./helpers/plugin-chrome.tsx";

const TREE: PlanTree = {
	nodes: [
		{ id: "a", title: "Alpha node" },
		{ id: "b", title: "Beta node" },
	],
	edges: [{ from: "a", to: "b" }],
	version: 1,
};

test("the plan outline reflects revisits in saved order and links only to available teaching steps", async () => {
	const tree = { ...TREE, nodes: [...TREE.nodes, { id: "c", title: "Gamma", summary: "First look at gamma." }] };
	const messages = [
		{ parts: [{ type: "tool-plan_init", state: "output-available", output: { tree } }] },
		...["a", "b", "a"].map(nodeId => ({ parts: [{ type: "tool-quiz", state: "input-available", input: { nodeId } }] })),
	];
	const followed: string[] = [];
	const fixture = await mountPluginChrome({ activate() {} },
		<PlanPopup messages={messages} onClose={() => {}}
			nodeLink={id => id === "b" ? { href: "#message-beta", label: "Go to teaching step" } : undefined}
			onFollowNode={href => followed.push(href)} />,
	);
	try {
		const popup = fixture.document.querySelector<HTMLElement>('[data-testid="plan-popup"]')!;
		const diagram = popup.querySelector<HTMLButtonElement>('[aria-label="Diagram"]')!;
		const outline = popup.querySelector<HTMLButtonElement>('[aria-label="Outline"]')!;
		const viewport = popup.querySelector<HTMLElement>("[data-plan-viewport]")!;
		assert.equal(diagram.getAttribute("aria-pressed"), "true");
		assert.match(popup.textContent!, /Step 1 of 3/);
		await fixture.click(outline);
		assert.equal(outline.getAttribute("aria-pressed"), "true");
		assert.equal(viewport.hidden, true);
		const list = popup.querySelector("ol")!;
		const rows = list.querySelectorAll("li");
		assert.equal(rows.length, 3);
		assert.equal(rows[0]!.getAttribute("aria-current"), "step");
		assert.match(rows[0]!.textContent!, /Alpha node.*Current/);
		assert.match(rows[1]!.textContent!, /Beta node.*Visited/);
		assert.match(rows[2]!.textContent!, /Gamma.*Upcoming.*First look at gamma/);
		assert.equal(list.querySelectorAll("a").length, 1);
		const link = list.querySelector("a")!;
		assert.equal(link.getAttribute("href"), "#message-beta");
		assert.equal(list.dispatchEvent(new window.Event("wheel", { bubbles: true, cancelable: true })), true);
		const click = new window.Event("click", { bubbles: true, cancelable: true });
		Object.assign(click, { button: 0 });
		await act(async () => { link.dispatchEvent(click); });
		assert.deepEqual(followed, ["#message-beta"]);
		await fixture.click(diagram);
		assert.equal(viewport.hidden, false);
		assert.equal(popup.querySelector("ol"), null);
	} finally {
		await fixture.close();
	}
});

function createPlanMessages(): LhMessage[] {
	const turn: LhMessage[] = [
		{
			id: "m_plan",
			role: "assistant",
			api: "openai-completions",
			provider: "fixture",
			model: "fixture",
			timestamp: 1,
			stopReason: "toolUse",
			usage: {
				input: 0,
				output: 0,
				cacheRead: 0,
				cacheWrite: 0,
				totalTokens: 0,
				cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
			},
			content: [
				{ type: "text", text: "Here is the session plan." },
				{ type: "toolCall", id: "call_plan", name: "plan_init", arguments: { tree: TREE } as never },
			],
		},
		{
			id: "r_plan",
			role: "toolResult",
			toolCallId: "call_plan",
			toolName: "plan_init",
			content: [{ type: "text", text: "ok" }],
			details: { ok: true, tree: TREE } as never,
			isError: false,
			timestamp: 2,
		},
	];
	return [...turn, ...planBlocksFor([], turn, TREE, turn)];
}

type Fixture = Awaited<ReturnType<typeof mountPluginChrome>>;

async function withPlan(messages: LhMessage[], check: (fixture: Fixture) => Promise<void>) {
	const savedObserver = Object.getOwnPropertyDescriptor(globalThis, "ResizeObserver");
	Object.assign(globalThis, {
		ResizeObserver: class {
			observe() {}
			unobserve() {}
			disconnect() {}
		},
	});
	let fixture: Fixture | undefined;
	try {
		fixture = await mountPluginChrome(
			{ activate() {} },
			<Chat chatId="one" title="Plan chip toggle" initialMessages={messages} />,
			{
				strictMode: true,
				pathname: "/chat/one",
				prepareDom(dom) {
					const prototype = dom.window.HTMLElement.prototype;
					const saved = [
						[dom.window, "location"],
						[dom.window, "localStorage"],
						[prototype, "getAnimations"],
						[prototype, "offsetWidth"],
					].map(([object, key]) => ({
						object: object as object,
						key: key as string,
						descriptor: Object.getOwnPropertyDescriptor(object, key as string),
					}));
					const values = new Map<string, string>();
					Object.defineProperty(dom.window, "location", {
						configurable: true,
						value: new URL("http://fixture/chat/one"),
					});
					Object.defineProperty(dom.window, "localStorage", {
						configurable: true,
						value: {
							getItem: (key: string) => values.get(key) ?? null,
							setItem: (key: string, value: string) => values.set(key, value),
							removeItem: (key: string) => values.delete(key),
						},
					});
					Object.defineProperty(prototype, "getAnimations", { configurable: true, value: () => [] });
					Object.defineProperty(prototype, "offsetWidth", {
						configurable: true,
						get() {
							return this.clientWidth;
						},
					});
					return () => {
						for (const { object, key, descriptor } of saved) {
							if (descriptor) Object.defineProperty(object, key, descriptor);
							else Reflect.deleteProperty(object, key);
						}
					};
				},
				fetch: async (input) => {
					const url = String(input);
					if (url === "/api/models") return Response.json({ providers: [], models: [], slots: {} });
					if (url === "/api/settings") return Response.json({});
					if (url === "/api/chats/one") return Response.json({ id: "one", messages });
					if (url === "/api/chats/one/side-chats") return Response.json({ threads: [] });
					if (url === "/api/jobs?chatId=one") return Response.json({ jobs: [], turnInFlight: false });
					assert.fail(`Unexpected fixture request: ${url}`);
				},
			},
		);

		await check(fixture);
	} finally {
		await fixture?.close();
		if (savedObserver) Object.defineProperty(globalThis, "ResizeObserver", savedObserver);
		else Reflect.deleteProperty(globalThis, "ResizeObserver");
	}
}

test("the lesson header shows the current topic in plan order, independently of the frozen plan block", async () => {
	const messages = createPlanMessages();
	const assistant = messages[0];
	assert.ok(assistant?.role === "assistant");
	messages.push({
		...assistant, id: "m_check", timestamp: 3,
		content: [{ type: "toolCall", id: "check", name: "quiz", arguments: {
			type: "check", nodeId: "b", question: "Which node?", options: [{ label: "Alpha" }, { label: "Beta" }],
			correctAnswer: "Beta", explanation: "The second node is Beta.",
		} }],
	}, newAnswerResult("check", "quiz", {
		kind: "quiz", questionType: "check", questionText: "Which node?", dontKnow: true, answers: [], answeredAt: "2026-01-01T00:00:00Z",
	}));
	await withPlan(messages, async fixture => {
		const doc = fixture.document;
		const progress = doc.querySelector('[aria-label="Lesson progress"]');
		assert.ok(progress);
		assert.equal(progress.textContent, "Step 2 of 2 · Beta node");
		assert.equal(progress.closest("[data-session-find-root]"), null);

		await fixture.render(<Chat chatId="one" title="Practice" kind="practice" initialMessages={messages} />);
		assert.equal(doc.querySelector('[aria-label="Lesson progress"]'), null);
		assert.equal(doc.querySelector('header a[aria-label="Home"]'), null);
		assert.ok(doc.querySelector('[data-phase="practice"]'));
	});
});

test("clicking the Plan chip toggles the plan popup and aria-expanded state", async () => {
	await withPlan(createPlanMessages(), async fixture => {
		const doc = fixture.document;
		const chip = () => doc.querySelector<HTMLButtonElement>('[data-testid="plan-chip"]');
		const popup = () => doc.querySelector<HTMLElement>('[data-testid="plan-popup"]');
		const closeBtn = () => doc.querySelector<HTMLButtonElement>('[data-testid="plan-popup-close"]');
		const planBlock = () => doc.querySelector<HTMLButtonElement>('[data-testid="plan-block-full"]');

		// 1. Initial state: plan-chip rendered with aria-expanded="false", popup absent.
		assert.ok(chip(), "plan-chip should render when planTree exists");
		const chrome = chip()!.closest<HTMLElement>('header'); assert.ok(chrome);
		const flow = chip()!.closest<HTMLElement>('[data-top-bar-flow]'); assert.ok(flow);
		assert.equal(flow.querySelector('a[aria-label="Home"]')?.getAttribute("href"), "/");
		assert.equal(doc.querySelector('[aria-label="Lesson progress"]'), null, "a plan alone has no current topic");
		const title = flow.querySelector('[data-plugin-chrome-title]');
		assert.ok(title?.classList.contains("font-title") && title.classList.contains("text-base"));
		assert.ok(!chip()!.classList.contains("uppercase"));
		assert.equal(flow.parentElement, chrome);
		assert.ok(chrome.classList.contains('min-w-0') && chrome.classList.contains('w-full'));
		assert.equal(chrome.querySelector('[data-right-panel-reveal]')?.parentElement, chrome);
		assert.ok(flow.querySelector('[data-testid="phase-chip"]'), "phase and plan share the bounded rail, not the reveal slot");
		assert.equal(chip()!.getAttribute("aria-expanded"), "false");
		assert.equal(popup(), null, "plan-popup should be absent initially");

		// 2. First click opens plan-popup and sets aria-expanded="true".
		await fixture.click(chip()!);
		assert.ok(popup(), "first click on plan-chip should mount plan-popup");
		assert.equal(chip()!.getAttribute("aria-expanded"), "true");

		// 3. Second click closes plan-popup and sets aria-expanded="false".
		await fixture.click(chip()!);
		assert.equal(popup(), null, "second click on plan-chip should unmount plan-popup");
		assert.equal(chip()!.getAttribute("aria-expanded"), "false");

		// 4. Third click reopens; close button closes and resets aria-expanded="false".
		await fixture.click(chip()!);
		assert.ok(popup(), "third click on plan-chip should reopen plan-popup");
		assert.equal(chip()!.getAttribute("aria-expanded"), "true");
		assert.ok(closeBtn(), "plan-popup-close button should be present");
		await fixture.click(closeBtn()!);
		assert.equal(popup(), null, "clicking plan-popup-close should close plan-popup");
		assert.equal(chip()!.getAttribute("aria-expanded"), "false");

		// 5. Opening via transcript PlanBlock then clicking plan-chip closes it.
		assert.ok(planBlock(), "transcript PlanBlock should render");
		await fixture.click(planBlock()!);
		assert.ok(popup(), "clicking PlanBlock should open plan-popup");
		assert.equal(chip()!.getAttribute("aria-expanded"), "true");

		await fixture.click(chip()!);
		assert.equal(popup(), null, "clicking plan-chip should close popup opened from PlanBlock");
		assert.equal(chip()!.getAttribute("aria-expanded"), "false");

		// The full canvas and its overlays never act as a backdrop dismiss target.
		await fixture.click(planBlock()!);
		assert.ok(popup(), "PlanBlock should reopen plan-popup");
		const canvas = popup()!.querySelector<HTMLElement>('[data-plan-viewport]')!;
		assert.ok(canvas);
		await fixture.click(canvas);
		assert.ok(popup(), "blank canvas click should not close Plan");
		await fixture.click(popup()!.querySelector<HTMLButtonElement>('[aria-label="Zoom in"]')!);
		assert.ok(popup(), "zooming should not close Plan");
		await fixture.click(popup()!);
		assert.ok(popup(), "even a click on the frame itself does not dismiss Plan");
		assert.equal(chip()!.getAttribute("aria-expanded"), "true");

		// Escape closes popup.
		const escapeEvent = new window.Event("keydown", { bubbles: true, cancelable: true });
		Object.defineProperty(escapeEvent, "key", { value: "Escape" });
		await act(async () => {
			doc.body.dispatchEvent(escapeEvent);
		});
		assert.equal(popup(), null, "Escape should close plan-popup");
		assert.equal(chip()!.getAttribute("aria-expanded"), "false");
	});
});
