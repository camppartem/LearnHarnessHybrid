import assert from "node:assert/strict";
import { test } from "node:test";
import { parseHTML } from "linkedom";
import { renderToStaticMarkup } from "react-dom/server";
import type { HomePlanNode } from "../components/home-data";
import { HomeStudyPlan } from "../components/home-study-plan";
import { mountPluginChrome } from "./helpers/plugin-chrome";

function render(plan: HomePlanNode[] | null) {
	const html = renderToStaticMarkup(
		<HomeStudyPlan title="Linear algebra" plan={plan} planError={false} retryPlan={() => {}} />,
	);
	return parseHTML(`<html><body>${html}</body></html>`).document;
}

test("Study plan follows the current step on a revisit without inferring completion", () => {
	const longTitle = "Eigenvectors".repeat(30);
	const doc = render([
		{ id: "a", title: "Vectors", status: "current" },
		{ id: "b", title: longTitle, status: "visited" },
		{ id: "c", title: "Projection", status: "upcoming" },
	]);
	const rows = doc.querySelectorAll("ol li");
	assert.equal(rows.length, 3);
	assert.equal(rows[0]!.getAttribute("aria-current"), "step");
	assert.match(doc.body.textContent!, /1 \/ 3/);
	assert.equal(rows[1]!.textContent, `Visited: ${longTitle}`);
	assert.equal(rows[2]!.textContent, "Upcoming: Projection");
	assert.doesNotMatch(doc.body.textContent!, /completed|done|✓/i);
});

test("Study plan distinguishes loading, an empty plan and an unstarted plan", () => {
	assert.match(render(null).querySelector('[role="status"]')!.textContent!, /Loading/);
	assert.match(render([]).body.textContent!, /No plan in this session yet/);
	const doc = render([{ id: "a", title: "Vectors", status: "upcoming" }]);
	assert.equal(doc.querySelector("[aria-current]"), null);
	assert.doesNotMatch(doc.body.textContent!, /\d+ \/ 1/);
	assert.match(doc.body.textContent!, /Upcoming: Vectors/);
});

test("The compact disclosure controls the shared plan and retry only runs on request", async () => {
	let retries = 0;
	const fixture = await mountPluginChrome({ activate() {} },
		<HomeStudyPlan title="Linear algebra" plan={null} planError retryPlan={() => { retries++; }} />,
	);
	try {
		const toggle = fixture.document.querySelector<HTMLButtonElement>("button[aria-controls]")!;
		const body = fixture.document.getElementById(toggle.getAttribute("aria-controls")!)!;
		assert.equal(toggle.getAttribute("aria-expanded"), "false");
		await fixture.click(toggle);
		assert.equal(toggle.getAttribute("aria-expanded"), "true");
		assert.ok(body.querySelector('[role="alert"]'));
		assert.equal(body.querySelector('[role="status"]'), null);
		assert.equal(retries, 0);
		await fixture.click(body.querySelector("button")!);
		assert.equal(retries, 1);
		await fixture.click(toggle);
		assert.equal(toggle.getAttribute("aria-expanded"), "false");
	} finally {
		await fixture.close();
	}
});
