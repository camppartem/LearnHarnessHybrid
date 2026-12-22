import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { renderToString } from "react-dom/server";
import { parseHTML } from "linkedom";
import { fauxAssistantMessage } from "@earendil-works/pi-ai";
import { newUserMessage, type LhMessage } from "../src/core/index.ts";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime.js";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime.js";
import { Chat } from "../components/chat.tsx";
import { ActivityProvider } from "../components/activity-dock.tsx";
import { InteractionLayersProvider } from "../components/interaction-layers.tsx";
import { PluginsProvider } from "../components/plugins.tsx";
import { ServerEventsProvider } from "../components/server-events.tsx";
import { AppearanceProvider } from "../components/settings/appearance.tsx";
import { SettingsDialogProvider } from "../components/settings/settings-dialog.tsx";
import { SidebarProvider } from "../components/sidebar.tsx";
import { DEFAULT_THEME } from "../src/core/themes.ts";

// `next dev` server-renders every chat page with React's development build,
// which seals each useRef object (Object.seal). A property assigned to a ref
// afterwards throws "object is not extensible" and the page returns 500.
// Production builds skip the seal, so only dev broke. This renders the chat
// the same way, inside the providers app/layout.tsx and AppShell give it.
describe("chat server render (React development build)", () => {
	function renderChat(messages: LhMessage[], kind: "teach" | "practice" = "teach") {
		const router = { bfcacheId: "fixture", back() {}, forward() {}, refresh() {}, hmrRefresh() {}, push() {}, replace() {}, async prefetch() {} };
		return renderToString(
			<AppRouterContext.Provider value={router}>
			<PathnameContext.Provider value="/chat/chat_dev_render">
			<ServerEventsProvider>
				<PluginsProvider>
					<AppearanceProvider initialAppearance={undefined} initialTheme={DEFAULT_THEME}>
						<SidebarProvider>
							<ActivityProvider>
								<InteractionLayersProvider>
									<SettingsDialogProvider>
										<Chat chatId="chat_dev_render" title="Dev render" kind={kind} initialMessages={messages} initialConfigured={false} />
									</SettingsDialogProvider>
								</InteractionLayersProvider>
							</ActivityProvider>
						</SidebarProvider>
					</AppearanceProvider>
				</PluginsProvider>
			</ServerEventsProvider>
			</PathnameContext.Provider>
			</AppRouterContext.Provider>,
		);
	}

	it("renders an empty teaching chat without throwing", () => {
		assert.match(renderChat([]), /Dev render/);
	});

	it("keeps the lesson layout scoped to teaching, with inline math and a copyable display equation", () => {
		const messages = [{ ...fauxAssistantMessage("Try $x$.\n\n$$\nx^2 + 1\n$$"), id: "math" }];
		const { document } = parseHTML(renderChat(messages));
		const passage = document.querySelector("[data-lesson] .lh-source-passage > .lh-prose");
		assert.ok(passage);
		assert.equal(passage.querySelectorAll(".lh-equation").length, 1);
		assert.equal(passage.querySelector(".lh-equation .katex")?.getAttribute("data-tex"), "x^2 + 1");
		assert.ok(passage.querySelector('.lh-equation button[aria-label="Copy equation source"]'));
		assert.ok(document.querySelector('[data-dock-mode="chat"] [role="textbox"].col-span-2'));

		const practice = parseHTML(renderChat(messages, "practice")).document;
		assert.equal(practice.querySelector("[data-lesson]"), null);
		assert.equal(practice.querySelector('[data-session-find-root]')?.getAttribute("style"), "max-width:none");
		assert.equal(practice.querySelector('[role="textbox"].col-span-2'), null);
	});

	it("keeps the author accessible without adding a label to the learner's text", () => {
		const text = "Что проверить?\n$x$ **literal**";
		const { document } = parseHTML(renderChat([newUserMessage(text), newUserMessage("", [
			{ type: "image", mimeType: "image/png", data: "AA==" },
		])]));
		const rows = document.querySelectorAll("[data-learner-passage]");
		assert.equal(rows.length, 2);
		const [message, attachment] = rows;
		assert.ok(message && attachment);
		assert.equal(message.getAttribute("aria-label"), "You");
		assert.equal(message.textContent, text);
		assert.equal(attachment.textContent, "");
		assert.ok(attachment.querySelector('img[alt="Submitted image"]'));
	});
});
