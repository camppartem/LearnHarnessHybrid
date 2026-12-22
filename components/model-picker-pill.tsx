"use client";

import type { ComponentProps } from "react";

/** The core and controlled plugin pickers share the very same trigger renderer. */
export function ModelPickerPill({ children, ...props }: ComponentProps<"button">) {
	return <button type="button" {...props}
		className="flex h-8 min-w-0 items-center gap-1.5 rounded-md bg-background/85 px-2 font-ui text-xs backdrop-blur transition-colors hover:bg-accent [&>span:first-child]:truncate">
		<span className="text-card-foreground">{children}</span>
		<span aria-hidden className="text-xs text-muted-foreground">▾</span>
	</button>;
}
