import type { DocumentState } from "./documents.ts";

export function noteStatus(state: DocumentState): string {
  // A retry can still carry the previous error while the request runs.
  if (state.reloading || (state.text === null && (!state.error || state.saving))) return "Loading notes…";
  if (state.saving) return "Saving…";
  if (state.error) return "";
  if (state.dirty) return "Unsaved changes";
  // An untouched blank note need not have a file on disk.
  return state.text ? "Saved" : "Autosave on";
}
