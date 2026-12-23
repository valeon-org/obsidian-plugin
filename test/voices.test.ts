/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { parseFavouriteVoices, parseVoiceList } from "../src/api/types";

const good = {
	available: true,
	voices: [
		{
			id: "slate",
			displayName: "Slate",
			description: "Calm",
			tags: { gender: "female", accent: "british" },
			previewUrl: "https://x.test/slate.mp3",
		},
	],
	authorVoice: null,
	platformVoice: "basalt",
};

describe("parseVoiceList", () => {
	test("accepts a well-formed body with object tags", () => {
		const r = parseVoiceList(good);
		expect(r.voices[0]?.id).toBe("slate");
		expect(r.platformVoice).toBe("basalt");
		expect(r.authorVoice).toBeNull();
	});

	test("accepts an unavailable empty list", () => {
		expect(
			parseVoiceList({ ...good, available: false, voices: [] }).available,
		).toBe(false);
	});

	test("accepts a body without favouriteVoiceIds (older site)", () => {
		const r = parseVoiceList(good);
		expect(r.favouriteVoiceIds).toBeUndefined();
	});

	test("accepts favouriteVoiceIds as strings", () => {
		expect(
			parseVoiceList({ ...good, favouriteVoiceIds: ["slate", "basalt"] })
				.favouriteVoiceIds,
		).toEqual(["slate", "basalt"]);
		expect(
			parseVoiceList({ ...good, favouriteVoiceIds: [] }).favouriteVoiceIds,
		).toEqual([]);
	});

	test("rejects a non-array or non-string favouriteVoiceIds", () => {
		for (const favouriteVoiceIds of [
			null,
			"slate",
			{ 0: "slate" },
			[3],
			[null],
		]) {
			expect(() => parseVoiceList({ ...good, favouriteVoiceIds })).toThrow(
				/Update the plugin/,
			);
		}
	});

	test("rejects malformed bodies", () => {
		for (const bad of [
			null,
			"x",
			{},
			{ ...good, voices: "nope" },
			{ ...good, available: "yes" },
			{ ...good, platformVoice: 3 },
			{ ...good, authorVoice: 3 },
			{ ...good, voices: [{ displayName: "x" }] },
		]) {
			expect(() => parseVoiceList(bad)).toThrow(/Update the plugin/);
		}
	});
});

describe("parseFavouriteVoices", () => {
	test("parseFavouriteVoices accepts { favouriteVoiceIds }", () => {
		expect(parseFavouriteVoices({ favouriteVoiceIds: ["slate"] })).toEqual({
			favouriteVoiceIds: ["slate"],
		});
		expect(parseFavouriteVoices({ favouriteVoiceIds: [] })).toEqual({
			favouriteVoiceIds: [],
		});
	});

	test("parseFavouriteVoices rejects malformed bodies", () => {
		for (const bad of [
			null,
			"x",
			{},
			[],
			{ favouriteVoiceIds: "slate" },
			{ favouriteVoiceIds: [1] },
			{ favouriteVoiceIds: null },
		]) {
			expect(() => parseFavouriteVoices(bad)).toThrow(
				"Valeon: unrecognised favourite voices response. Update the plugin to match the site.",
			);
		}
	});
});
