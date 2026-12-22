"use client";

import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from "react";
import type { InterfaceLanguage } from "@/src/core";
import { translator } from "./translate";

export { translator, pluginName, type Translate } from "./translate";

const Language = createContext<InterfaceLanguage>("en");
const ChangeLanguage = createContext<(language: InterfaceLanguage) => void>(() => {});

export function LanguageProvider({ initialLanguage, children }: {
	initialLanguage: InterfaceLanguage;
	children: ReactNode;
}) {
	const [language, setLanguage] = useState(initialLanguage);
	useLayoutEffect(() => {
		document.documentElement.lang = language;
	}, [language]);
	return (
		<ChangeLanguage.Provider value={setLanguage}>
			<Language.Provider value={language}>{children}</Language.Provider>
		</ChangeLanguage.Provider>
	);
}

export function useT() {
	return translator(useContext(Language));
}

export function useChangeLanguage() {
	return useContext(ChangeLanguage);
}
