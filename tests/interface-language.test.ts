import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { translator } from "../components/i18n/translate.ts";
import { commonRu } from "../components/i18n/common-ru.ts";
import { graphRu } from "../components/i18n/graph-ru.ts";
import { settingsRu } from "../components/i18n/settings-ru.ts";
import { shellRu } from "../components/i18n/shell-ru.ts";
import { studyRu } from "../components/i18n/study-ru.ts";

const directory = mkdtempSync(path.join(tmpdir(), "lh-interface-language-"));
process.env.LH_DATA_DIR = directory;
process.env.LH_AUTH_FILE = path.join(directory, "auth.json");
after(() => rmSync(directory, { recursive: true, force: true }));

const { readSettings, writeSettings } = await import("../src/store/settings.ts");
const { sanitizeUserSettings } = await import("../src/core/settings.ts");
const { readThemeBoot } = await import("../src/server/theme-boot.ts");
const { PUT } = await import("../app/api/settings/[section]/route.ts");

test("the first render uses the saved interface language, independently of dictation", async () => {
	assert.equal(readThemeBoot().language, "en");
	writeSettings({ version: 1, general: { autoUpdate: false }, dictation: { language: "pl" } });
	const put = (language: unknown) => PUT(new Request("http://localhost/api/settings/general", {
		method: "PUT", headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ language, autoUpdate: false }),
	}), { params: Promise.resolve({ section: "general" }) });
	assert.equal((await put("ru")).status, 200);
	assert.equal(readThemeBoot().language, "ru");
	const saved = readSettings();
	assert.deepEqual(saved?.general, { autoUpdate: false, language: "ru" });
	assert.equal(saved?.dictation?.language, "pl");
	for (const value of ["uk", "ru-RU", null, 2, ["en"]]) {
		assert.equal((await put(value)).status, 400);
		assert.deepEqual(readSettings(), saved);
	}
	assert.equal((await put("en")).status, 200);
	assert.equal(readThemeBoot().language, "en");
	assert.deepEqual(sanitizeUserSettings({ version: 1, general: { language: "bad", autoUpdate: false } })?.general, { autoUpdate: false });
});

test("Russian translations are unambiguous and preserve all interpolation slots", () => {
	const seen = new Set<string>();
	const slots = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
	for (const group of [commonRu, graphRu, settingsRu, shellRu, studyRu]) {
		for (const [source, translated] of Object.entries(group)) {
			assert.ok(!seen.has(source), `Duplicate translation: ${source}`);
			seen.add(source);
			assert.ok(translated.trim(), source);
			assert.deepEqual(slots(translated), slots(source), source);
			assert.equal(translator("ru")(source), translated);
			assert.equal(translator("en")(source), source);
		}
	}
});

test("labels use Russian plural rules without translating user data or missing keys", () => {
	const t = translator("ru");
	assert.equal(t("Language"), "Язык");
	assert.equal(t("Step {step} of {total}", { step: 2, total: 3 }), "Шаг 2 из 3");
	assert.equal(t("Expand folder {name}", { name: "Settings {name} $&" }), "Развернуть папку «Settings {name} $&»");
	assert.equal(t("toString"), "toString");
	assert.equal(t("Unknown external error"), "Unknown external error");
	assert.deepEqual([0, 1, 2, 5, 11, 21, 22, 111].map(n => t.plural(n, "step", "steps", ["шаг", "шага", "шагов"])),
		["шагов", "шаг", "шага", "шагов", "шагов", "шаг", "шага", "шагов"]);
});
