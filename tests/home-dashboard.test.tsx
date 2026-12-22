import assert from "node:assert/strict";
import { test } from "node:test";
import { parseHTML } from "linkedom";
import { renderToStaticMarkup } from "react-dom/server";
import type { ChatListItem } from "../src/core/contracts.ts";
import { LessonOverview, RecentSessions } from "../components/home-dashboard.tsx";

const lesson: ChatListItem = {
	id: "chat_1", title: "Choosing a learning rate", kind: "teach", messageCount: 3,
	createdAt: "2026-01-01", updatedAt: "2026-01-02", phase: "teach",
	pendingQuestion: true, pendingProblem: false, busy: false, compacting: false,
};

test("Resume points directly to the saved lesson and shows the actual position on a revisit", () => {
	const html = renderToStaticMarkup(<LessonOverview lesson={lesson} disabled={false} onPractice={() => {}}
		plan={[{ id: "a", title: "Slope", status: "current" }, { id: "b", title: "Loss", status: "visited" }]} />);
	const { document } = parseHTML(html);
	assert.equal(document.querySelector("a")?.getAttribute("href"), "/chat/chat_1");
	assert.equal(document.querySelector("h1")?.textContent, lesson.title);
	assert.match(document.querySelector("p")!.textContent!, /Step 1 of 2.*Slope/);
	assert.equal(document.querySelector("button")?.getAttribute("type"), "button");
});

test("An unanswered question without a current topic has no invented step number", () => {
	const html = renderToStaticMarkup(<LessonOverview lesson={lesson} disabled onPractice={() => {}} plan={[]} />);
	assert.match(html, /Waiting for your answer/);
	assert.doesNotMatch(html, /Step [0-9]/);
	assert.ok(parseHTML(html).document.querySelector("button")?.hasAttribute("disabled"));
});

test("Recent sessions can open practice directly, and an empty list adds no heading", () => {
	assert.equal(renderToStaticMarkup(<RecentSessions sessions={[]} />), "");
	const html = renderToStaticMarkup(<RecentSessions sessions={[{ ...lesson, id: "practice1", kind: "practice" }, lesson]} />);
	const { document } = parseHTML(html);
	assert.deepEqual([...document.querySelectorAll("a")].map(link => link.getAttribute("href")), ["/chat/practice1", "/chat/chat_1"]);
	assert.ok(document.querySelector('[aria-label="Practice"]'));
});
