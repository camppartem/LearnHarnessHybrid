import { Home } from "@/components/home";
import { readSettingsRecord } from "@/src/server";
import { resolveSettings, slotsConfigured } from "@/src/core";

// Re-read the model setup and graph display preference on each visit.
export const dynamic = "force-dynamic";

export default function GraphPage() {
	const record = readSettingsRecord();
	const rendering = resolveSettings(record ?? null).graph.rendering;
	return (
		<Home graph initialConfigured={slotsConfigured(record?.models)} rendering={rendering} />
	);
}
