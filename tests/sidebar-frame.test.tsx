import { act } from "react";
import { createRoot } from "react-dom/client";
import { parseHTML } from "linkedom";
import { test } from "node:test";
import assert from "node:assert/strict";
import { InteractionLayersProvider } from "../components/interaction-layers.tsx";
import { SidebarProvider, useSidebar } from "../components/sidebar.tsx";
import { SidebarFrame } from "../components/sidebar-frame.tsx";

function Panel() {
	const { open, toggle, overlay, viewport, preferredWidth, resize } = useSidebar();
	return <>
		<button onClick={toggle}>Toggle</button>
		<SidebarFrame open={open} onDismiss={toggle} overlay={overlay} viewport={viewport} preferredWidth={preferredWidth} onResize={resize}>
			<button>Session</button>
		</SidebarFrame>
	</>;
}

test("narrow web overlays and temporary width clamps leave desktop preferences intact", async () => {
	const dom = parseHTML("<html><body><main></main></body></html>");
	const stored = new Map<string, string>();
	const globals = {
		window: dom.window, document: dom.document, IS_REACT_ACT_ENVIRONMENT: true, innerWidth: 390,
		localStorage: {
			getItem: (key: string) => stored.get(key) ?? null,
			setItem: (key: string, value: string) => stored.set(key, value),
		},
	};
	const saved = new Map(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
	for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, { configurable: true, value, writable: true });
	const root = createRoot(document.querySelector("main")!);
	const toggle = () => act(async () => document.querySelector("button")!.click());
	const resize = (width: number) => act(async () => {
		Object.defineProperty(window, "innerWidth", { configurable: true, value: width });
		window.dispatchEvent(new dom.window.Event("resize"));
	});
	const handle = () => document.querySelector<HTMLElement>('[role="separator"]');
	try {
		await act(async () => root.render(<InteractionLayersProvider><SidebarProvider><Panel /></SidebarProvider></InteractionLayersProvider>));
		const panel = document.querySelector("aside")!;
		assert.ok(panel.hasAttribute("inert"));
		await toggle();
		assert.ok(panel.classList.contains("fixed"));
		assert.equal(panel.style.width, "244px");
		assert.equal(handle(), null);
		const backdrop = document.querySelector<HTMLElement>('[data-testid="sidebar-backdrop"]')!;
		await act(async () => {
			for (const type of ["pointerdown", "pointerup", "click"]) {
				backdrop.dispatchEvent(Object.assign(new dom.window.Event(type, { bubbles: true }), { button: 0, pointerId: 1, isPrimary: true }));
			}
		});
		assert.equal(document.querySelector('[data-testid="sidebar-backdrop"]'), null);
		await toggle();
		await act(async () => {
			panel.dispatchEvent(Object.assign(new dom.window.Event("keydown", { bubbles: true }), { key: "Escape" }));
		});
		assert.equal(parseFloat(panel.style.width), 0);
		assert.equal(stored.has("lh:sidebar-open"), false);
		await resize(1280);
		assert.ok(!panel.classList.contains("fixed"));
		assert.equal(handle()?.getAttribute("aria-valuenow"), "244");
		const event = async (type: string, props: object) => act(async () => {
			handle()!.dispatchEvent(Object.assign(new dom.window.Event(type, { bubbles: true }), props));
		});
		await event("keydown", { key: "ArrowRight" });
		assert.equal(panel.style.width, "260px");
		handle()!.setPointerCapture = () => {};
		await event("pointerdown", { pointerId: 1, button: 0, clientX: 260 });
		await event("pointermove", { pointerId: 1, clientX: 380 });
		assert.equal(panel.style.width, "380px");
		assert.equal(stored.get("lh:sidebar-width"), "260");
		await event("pointerup", { pointerId: 1 });
		assert.equal(stored.get("lh:sidebar-width"), "380");
		await resize(928);
		assert.equal(panel.style.width, "288px");
		assert.equal(handle()?.getAttribute("aria-valuemax"), "288");
		await event("keydown", { key: "ArrowRight" });
		await resize(1280);
		assert.equal(panel.style.width, "380px");
		await toggle();
		await resize(390);
		await toggle();
		await resize(1280);
		assert.ok(panel.hasAttribute("inert"));
		assert.equal(stored.get("lh:sidebar-open"), "0");
	} finally {
		await act(async () => root.unmount());
		for (const [key, descriptor] of saved) {
			if (descriptor) Object.defineProperty(globalThis, key, descriptor);
			else Reflect.deleteProperty(globalThis, key);
		}
	}
});
