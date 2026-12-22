import { useT } from "@/components/i18n";
import { useMemo } from "react";
import { parseComposerTokens } from "@/src/core";
import { FilePathChip } from "./file-path-chip";
import type { PopupMessage } from "./plan-block";

/** Show only references the learner shared. Never probe the file system. */
export function LessonMaterials({ messages }: { messages: readonly PopupMessage[] }) {
	const t = useT();
	const { files, images } = useMemo(() => {
		const paths = new Set<string>();
		let images = 0;
		for (const message of messages) {
			if (!("role" in message) || message.role !== "user") continue;
			for (const part of message.parts) {
				if (part.type === "image") images++;
				if (part.type !== "text" || !("text" in part) || typeof part.text !== "string") continue;
				for (const token of parseComposerTokens(part.text)) {
					if (token.kind === "path") paths.add(token.path);
				}
			}
		}
		return { files: [...paths], images };
	}, [messages]);
	return (
		<details className="mt-4 border-t pt-3 font-ui text-sm">
			<summary className="cursor-pointer rounded-sm py-1 font-medium">
				{t("Materials")} <span className="ml-1 text-xs tabular-nums text-muted-foreground">{files.length + images}</span>
			</summary>
			{files.length > 0 && (
				<ul className="mt-2 space-y-2">
					{files.map(path => <li key={path} className="min-w-0">
						<FilePathChip path={path} />
						<p className="mt-1 select-text text-xs text-muted-foreground wrap-anywhere">{path}</p>
					</li>)}
				</ul>
			)}
			{images > 0 && <p className="mt-2 text-muted-foreground">{t("{count} {images} in your messages", {
				count: images, images: t.plural(images, "image", "images", ["изображение", "изображения", "изображений"]),
			})}</p>}
			{files.length + images === 0 && <p className="mt-2 text-muted-foreground">{t("Files and images you share in this lesson will appear here.")}</p>}
		</details>
	);
}
