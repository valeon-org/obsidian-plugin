import type { ObsidianFrontmatter, WireFrontmatter } from "../api/types";

/**
 * Wire copy of a note's frontmatter. A linked note (it has a `postId`)
 * without a `voice:` key sends `voice: null`, clearing the post's override
 * so "no key" means "use my default". A first publish has nothing to clear.
 */
export function withVoiceClear(
	frontmatter: ObsidianFrontmatter,
	postId: string | undefined,
): WireFrontmatter {
	const wire: WireFrontmatter = { ...frontmatter };
	if (postId && frontmatter.voice === undefined) wire.voice = null;
	return wire;
}
