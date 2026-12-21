import type { NarrationVoice } from "../api/types";

/**
 * Voices matching the picker's search box, in their original order. Every
 * word of the query must start a word somewhere in the voice's name, id,
 * description or tags, case-insensitively ("male" does not match
 * "female"). A blank query keeps every voice. A port of the dashboard's
 * `filterVoices` (voiceView.ts); keep the two in step.
 */
export function filterVoices<V extends NarrationVoice>(
	voices: readonly V[],
	query: string,
): V[] {
	const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
	if (words.length === 0) return [...voices];
	const patterns = words.map(
		(w) =>
			new RegExp(`(^|[^a-z0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`),
	);
	return voices.filter((v) => {
		const text = [
			v.displayName,
			v.id,
			v.description,
			...Object.values(v.tags ?? {}).filter(
				(t): t is string => typeof t === "string",
			),
		]
			.join(" ")
			.toLowerCase();
		return patterns.every((p) => p.test(text));
	});
}
