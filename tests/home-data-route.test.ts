import assert from "node:assert/strict";
import fs from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { fauxAssistantMessage, fauxToolCall } from "@earendil-works/pi-ai";

const scratch = fs.mkdtempSync(path.join(tmpdir(), "lh-home-plan-"));
process.env.LH_DATA_DIR = scratch;
process.env.LH_AUTH_FILE = path.join(scratch, "auth.json");
after(() => fs.rmSync(scratch, { recursive: true, force: true }));
const { chatStore } = await import("../src/store/chats.ts");
const { GET } = await import("../app/api/chats/[id]/route.ts");

function getPlan(id: string) {
	return GET(new Request(`http://localhost/api/chats/${id}?view=plan`), { params: Promise.resolve({ id }) });
}

test("Home reads only the authored nodes and live positions, preserving the saved session", async () => {
	const { id } = chatStore.createChat("Private title");
	const nodes = [
		{ id: "b", title: "Beta", summary: "About beta", privateField: "hidden" },
		{ id: "a", title: "Alpha" },
		{ id: "c", title: "Gamma" },
	];
	chatStore.saveTree(id, { nodes, edges: [{ from: "a", to: "b" }], version: 2 });
	chatStore.saveMessages(id, [
		{ id: "input", role: "user", timestamp: 0, content: "Private notes" },
		...["b", "a", "b", "removed"].map((nodeId, i) => ({
			...fauxAssistantMessage(fauxToolCall(i === 2 ? "explain" : "quiz", { nodeId })),
			id: `question-${i}`,
		})),
	]);
	const file = path.join(scratch, "chats", `${id}.json`);
	const before = fs.readFileSync(file);
	const response = await getPlan(id);
	assert.equal(response.status, 200);
	assert.deepEqual(await response.json(), { nodes: [
		{ id: "b", title: "Beta", summary: "About beta", status: "current" },
		{ id: "a", title: "Alpha", status: "visited" },
		{ id: "c", title: "Gamma", status: "upcoming" },
	] });
	assert.deepEqual(fs.readFileSync(file), before);
});

test("Home distinguishes a missing session, a missing plan and a plan before any tagged check", async () => {
	assert.equal((await getPlan("deleted")).status, 404);
	const { id } = chatStore.createChat("Starting");
	assert.deepEqual(await (await getPlan(id)).json(), { nodes: [] });
	chatStore.saveTree(id, { nodes: [{ id: "a", title: "Alpha" }], edges: [], version: 1 });
	assert.deepEqual(await (await getPlan(id)).json(), { nodes: [{ id: "a", title: "Alpha", status: "upcoming" }] });
});
