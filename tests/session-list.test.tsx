import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { parseHTML } from "linkedom";
import React, { act } from "react";
import { ServerEventsProvider, type NotifySource } from "../components/server-events.tsx";
import { SessionListProvider, useSessionList } from "../components/session-list.tsx";
import type { ChatListItem } from "../src/core/contracts.ts";

function chat(id: string): ChatListItem {
	return {
		id, title: id, kind: "teach", messageCount: 1, createdAt: "2026-01-01", updatedAt: "2026-01-02",
		phase: "teach", pendingQuestion: false, pendingProblem: false, busy: false, compacting: false,
	};
}

async function mount(t: TestContext) {
	const { window, document } = parseHTML("<html><body><main></main></body></html>");
	const globals = { React, window, document, IS_REACT_ACT_ENVIRONMENT: true };
	const saved = Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);
	Object.assign(globalThis, globals);
	const { createRoot } = await import("react-dom/client");
	const root = createRoot(document.querySelector("main")!);
	t.mock.timers.enable({ apis: ["setTimeout"] });
	t.after(async () => {
		await act(async () => root.unmount());
		t.mock.timers.reset();
		for (const [key, descriptor] of saved) {
			if (descriptor) Object.defineProperty(globalThis, key, descriptor);
			else Reflect.deleteProperty(globalThis, key);
		}
	});

	const pending: ((response: Response) => void)[] = [];
	const urls: string[] = [];
	t.mock.method(globalThis, "fetch", (url: string) => {
		urls.push(url);
		return new Promise<Response>(resolve => pending.push(resolve));
	});
	const events = new Map<string, (data: string) => void>();
	let reopen: () => void;
	const connect = (): NotifySource => ({
		close() { events.clear(); },
		onEvent(name, fn) { events.set(name, fn); },
		onOpen(fn) { reopen = fn; },
	});
	const consumers = {} as Record<"home" | "sidebar", ReturnType<typeof useSessionList>>;
	function Consumer({ name }: { name: keyof typeof consumers }) {
		consumers[name] = useSessionList();
		return null;
	}
	return {
		consumers, urls,
		render: (pathname: string, active: boolean, sidebar = false) => act(async () => {
			root.render(<ServerEventsProvider connect={connect}>
				<SessionListProvider pathname={pathname} active={active}>
					{sidebar && <Consumer name="sidebar" />}
					{pathname === "/" && <Consumer name="home" />}
				</SessionListProvider>
			</ServerEventsProvider>);
		}),
		respond: (chats: ChatListItem[], status = 200) => act(async () => {
			const resolve = pending.shift();
			assert.ok(resolve, "expected a pending session list request");
			resolve(Response.json({ chats }, { status }));
		}),
		reopen: () => act(async () => reopen()),
		changed: () => act(async () => {
			events.get("chats-changed")!("{}");
			t.mock.timers.tick(250);
		}),
		rename: (id: string, title: string) => act(async () => {
			window.dispatchEvent(new window.CustomEvent("lh:chat-renamed", { detail: { id, title } }));
		}),
	};
}

test("Home refreshes on activation and navigation with the sidebar closed", async t => {
	const list = await mount(t);
	await list.render("/graph", false);
	assert.equal(list.urls.length, 0);
	await list.render("/graph", true, true);
	await list.respond([chat("sidebar")]);
	assert.equal(list.consumers.sidebar.chats?.[0]?.id, "sidebar");
	await list.render("/graph", false);
	await list.render("/", true);
	await list.respond([chat("first")]);
	assert.equal(list.consumers.home.chats?.[0]?.id, "first");
	await list.changed();
	await list.respond([chat("second")]);
	assert.equal(list.consumers.home.chats?.[0]?.id, "second");
	await list.render("/graph", true, true);
	await list.respond([]);
	await list.render("/", true);
	await list.respond([chat("third")]);
	assert.equal(list.consumers.home.chats?.[0]?.id, "third");
});

test("Home and sidebar share one request, live title edits and deletions", async t => {
	const list = await mount(t);
	await list.render("/", true, true);
	await list.respond([chat("a"), chat("b")]);
	assert.deepEqual(list.urls, ["/api/chats"]);
	const consumers = list.consumers;
	assert.equal(consumers.home.chats, consumers.sidebar.chats);
	await list.rename("a", "Revised");
	assert.equal(consumers.home.chats?.[0]?.title, "Revised");
	assert.equal(consumers.sidebar.chats?.[0]?.title, "Revised");
	await act(async () => consumers.sidebar.removeChats(new Set(["b"])));
	assert.deepEqual(consumers.home.chats?.map(c => c.id), ["a"]);
	assert.equal(consumers.home.chats, consumers.sidebar.chats);
	await list.changed();
	await list.respond([]);
	assert.deepEqual(consumers.home.chats, []);
	assert.deepEqual(consumers.sidebar.chats, []);
});

test("a failed resync keeps the shared snapshot until a successful Home retry", async t => {
	const list = await mount(t);
	await list.render("/", true, true);
	await list.respond([chat("a")]);
	await list.reopen();
	await list.respond([], 503);
	assert.equal(list.consumers.home.error, true);
	assert.deepEqual(list.consumers.home.chats, [chat("a")]);
	await act(async () => { list.consumers.home.refresh(); });
	await list.respond([chat("b")]);
	assert.equal(list.consumers.home.error, false);
	assert.deepEqual(list.consumers.sidebar.chats, [chat("b")]);
});

test("a session change during a slow refresh triggers a fresh read after the old response", async t => {
	const list = await mount(t);
	await list.render("/", true);
	await list.changed();
	await list.changed();
	assert.deepEqual(list.urls, ["/api/chats"]);
	await list.respond([chat("deleted")]);
	assert.equal(list.consumers.home.chats, null, "never publish a superseded response");
	await list.respond([]);
	assert.deepEqual(list.consumers.home.chats, []);
	assert.equal(list.urls.length, 2);
});
