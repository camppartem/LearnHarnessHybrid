import React from "react";
import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { LessonMaterials } from "../components/lesson-materials.tsx";
import { quoteFilePath } from "../src/core/file-paths.ts";
(globalThis as Record<string, unknown>).React = React;

test("materials list deduplicates learner paths and never includes teacher examples or image payloads", () => {
	const path = quoteFilePath("C:/Courses/Linear algebra.pdf");
	const messages = [
		{ role: "user", parts: [{ type: "text", text: path + " " + path }, { type: "image", data: "private-payload" }] },
		{ role: "assistant", parts: [{ type: "text", text: quoteFilePath("/example.pdf") }] },
	];
	const html = renderToStaticMarkup(<LessonMaterials messages={messages} />);
	assert.equal(html.match(/<li /g)?.length, 1);
	assert.match(html, /Linear algebra.pdf/);
	assert.match(html, /1 image in your messages/);
	assert.doesNotMatch(html, /example.pdf|private-payload/);
});

test("materials explain an empty lesson", () => {
	assert.match(renderToStaticMarkup(<LessonMaterials messages={[]} />), /Files and images/);
});
