import type { InterfaceLanguage, PluginInfo } from "@/src/core";
import { commonRu } from "./common-ru";
import { graphRu } from "./graph-ru";
import { settingsRu } from "./settings-ru";
import { studyRu } from "./study-ru";
import { shellRu } from "./shell-ru";

// Only app-authored messages are keys. Interpolate data after translation,
// so a lesson, filename or model called "Settings" stays exactly as entered.
const russian: Record<string, string> = Object.assign(Object.create(null), commonRu, graphRu, settingsRu, studyRu, shellRu);
const plurals = new Intl.PluralRules("ru");

export interface Translate {
	(message: string, values?: Readonly<Record<string, string | number>>): string;
	readonly locale: InterfaceLanguage;
	plural(count: number, singular: string, plural: string, ru: readonly [string, string, string]): string;
}

function createTranslator(locale: InterfaceLanguage): Translate {
	const translate = (message: string, values?: Readonly<Record<string, string | number>>) => {
		const text = locale === "ru" ? russian[message] ?? message : message;
		if (!values) return text;
		return text.replace(/\{(\w+)\}/g, (token, key: string) =>
			Object.hasOwn(values, key) ? String(values[key]) : token);
	};
	return Object.assign(translate, {
		locale,
		plural(count: number, singular: string, plural: string, ru: readonly [string, string, string]) {
			if (locale === "en") return count === 1 ? singular : plural;
			const form = plurals.select(count);
			return ru[form === "one" ? 0 : form === "few" ? 1 : 2];
		},
	});
}

const translations = { en: createTranslator("en"), ru: createTranslator("ru") };
export function translator(locale: InterfaceLanguage): Translate {
	return translations[locale];
}

/** Plugin authors own their labels. Only the bundled manifests are localizable. */
export function pluginName(t: Translate, info: PluginInfo) {
	const name = info.manifest?.name;
	return name && info.origin === "core" ? t(name) : name ?? info.id;
}
