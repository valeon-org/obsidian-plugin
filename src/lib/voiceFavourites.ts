// Favourite voices in the voice picker. Pure helpers, no `obsidian` import,
// so they are tested without the Obsidian module.

import type { VoiceListResponse } from "../api/types";

/**
 * The favourite ids as a set, or null when the list has no
 * `favouriteVoiceIds` (a site older than favourite voices): no stars then.
 */
export function favouriteSet(
	list: Pick<VoiceListResponse, "favouriteVoiceIds">,
): Set<string> | null {
	return list.favouriteVoiceIds ? new Set(list.favouriteVoiceIds) : null;
}

/** The star button's accessible name. */
export function starLabel(displayName: string): string {
	return `Favourite ${displayName}`;
}

/** The star button's text: filled when a favourite, outline otherwise. */
export function starGlyph(on: boolean): "★" | "☆" {
	return on ? "★" : "☆";
}
