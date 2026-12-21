/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import type { NarrationVoice } from "../src/api/types";
import { filterVoices } from "../src/lib/voiceFilter";

// Same cases as the dashboard's `filterVoices` tests, so the two searches
// behave alike.
const ROWS: NarrationVoice[] = [
	{
		id: "linen",
		displayName: "Linen",
		description: "A warm, mid-range narrator",
		tags: { age: "30s", character: "narrator", gender: "female" },
	},
	{
		id: "heath",
		displayName: "Heath",
		description: "Cheerful and down-to-earth",
		tags: { accent: "Yorkshire", gender: "male" },
	},
	{
		id: "bramble-2",
		displayName: "Bramble",
		description: "",
		tags: {},
	},
];
const ids = (q: string) => filterVoices(ROWS, q).map((v) => v.id);

describe("filterVoices", () => {
	test("an empty or blank query keeps every voice in order", () => {
		expect(ids("")).toEqual(["linen", "heath", "bramble-2"]);
		expect(ids("   ")).toEqual(["linen", "heath", "bramble-2"]);
	});

	test("matches the display name, case-insensitively", () => {
		expect(ids("LIN")).toEqual(["linen"]);
	});

	test("matches the id, description and tag values", () => {
		expect(ids("bramble-2")).toEqual(["bramble-2"]);
		expect(ids("down-to-earth")).toEqual(["heath"]);
		expect(ids("yorkshire")).toEqual(["heath"]);
	});

	test("every word must match somewhere in the voice", () => {
		expect(ids("female narrator")).toEqual(["linen"]);
		expect(ids("male yorkshire")).toEqual(["heath"]);
		expect(ids("female yorkshire")).toEqual([]);
	});

	test("a word matches the start of a word only, so male is not female", () => {
		expect(ids("male")).toEqual(["heath"]);
	});

	test("regex characters in the query are literal", () => {
		expect(ids("(")).toEqual([]);
		expect(ids("mid.range")).toEqual([]);
	});

	test("tolerates a voice without tags", () => {
		const bare = { id: "x", displayName: "X", description: "" };
		expect(
			filterVoices([bare as unknown as NarrationVoice], "x").map((v) => v.id),
		).toEqual(["x"]);
	});
});
