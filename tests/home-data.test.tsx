import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { parseHTML } from "linkedom";
import React, { act } from "react";
import type { ChatListItem } from "../src/core/contracts.ts";

function session(id: string, kind: ChatListItem["kind"] = "teach", messageCount = 1): ChatListItem {
	return {
		id, title: id, kind, messageCount, createdAt: "2026-01-01", updatedAt: "2026-01-02",
		phase: "teach", pendingQuestion: false, pendingProblem: false, busy: false, compacting: false,
	};
}

async function mount(t: TestContext) {
	const { useHomeData } = await import("../components/home-data.ts");
	const { window, document } = parseHTML("<html><body><main></main></body></html>");
	const globals = { window, document, IS_REACT_ACT_ENVIRONMENT: true };
	const saved = Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);
	Object.assign(globalThis, globals);
	const { createRoot } = await import("react-dom/client");
	const root = createRoot(document.querySelector("main")!);
	t.after(async () => {
		await act(async () => root.unmount());
		for (const [key, descriptor] of saved) {
			if (descriptor) Object.defineProperty(globalThis, key, descriptor);
			else Reflect.deleteProperty(globalThis, key);
		}
	});

	const requests: { url: string; resolve: (response: Response) => void }[] = [];
	// Deliver even aborted requests so that stale responses really do reach the hook.
	t.mock.method(globalThis, "fetch", (url: string) => new Promise<Response>(resolve => requests.push({ url, resolve })));
	let state: ReturnType<typeof useHomeData>;
	function Harness({ chats, active }: { chats: ChatListItem[] | null; active: boolean }) {
		state = useHomeData(chats, active);
		return null;
	}
	return {
		requests,
		get data() { return state; },
		render: (chats: ChatListItem[] | null, active = true) => act(async () => root.render(<Harness chats={chats} active={active} />)),
		respond: (index: number, response: Response) => act(async () => requests[index]!.resolve(response)),
	};
}

test("Home resumes the newest nonempty lesson and lists three other nonempty sessions in sidebar order", async t => {
	const home = await mount(t);
	const practice = session("practice", "practice");
	const empty = session("empty", "teach", 0);
	const chats = [practice, empty, session("lesson"), session("older"), session("lab", "practice"), session("last")];
	await home.render(null);
	await home.render([practice, empty]);
	assert.equal(home.data.lesson?.id, undefined);
	assert.deepEqual(home.data.recent, [practice]);
	await home.render(chats, false);
	assert.equal(home.requests.length, 0);
	await home.render(chats);
	assert.equal(home.data.lesson?.id, "lesson");
	assert.deepEqual(home.data.recent.map(chat => chat.id), ["practice", "older", "lab"]);
	assert.equal(home.data.plan, null);
	await home.render(structuredClone(chats));
	assert.deepEqual(home.requests.map(r => r.url), ["/api/chats/lesson?view=plan"]);
	await home.render(chats, false);
	await home.respond(0, new Response(null, { status: 500 }));
	await home.render(chats);
	assert.equal(home.data.planError, false);
	await home.respond(1, Response.json({ nodes: [] }));
	assert.deepEqual(home.data.plan, []);
});

test("Home ignores late plans and reloads the same lesson after a new turn", async t => {
	const home = await mount(t);
	await home.render([session("old")]);
	await home.render([session("new")]);
	const nodes = [{ id: "n", title: "Current", status: "current" }];
	await home.respond(1, Response.json({ nodes }));
	await home.respond(0, Response.json({ nodes: [] }));
	assert.deepEqual(home.data.plan, nodes);
	await home.render([{ ...session("new"), updatedAt: "2026-01-03" }]);
	assert.equal(home.data.plan, null);
	await home.respond(2, Response.json({ nodes: [] }));
	assert.deepEqual(home.data.plan, []);
	assert.equal(home.data.planError, false);
});

test("Home distinguishes failure from no plan and clears the error during retry", async t => {
	const home = await mount(t);
	await home.render([session("lesson")]);
	await home.respond(0, new Response(null, { status: 503 }));
	assert.equal(home.data.planError, true);
	assert.equal(home.data.plan, null);
	await act(async () => home.data.retryPlan());
	assert.equal(home.data.planError, false);
	await home.respond(1, Response.json({ nodes: [] }));
	assert.deepEqual(home.data.plan, []);
});
