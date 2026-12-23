/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { favouriteSet, starGlyph, starLabel } from "../src/lib/voiceFavourites";

describe("voice favourites", () => {
	test("favouriteSet is null when the list has no favouriteVoiceIds", () => {
		expect(favouriteSet({})).toBeNull();
	});

	test("favouriteSet holds the ids", () => {
		const set = favouriteSet({ favouriteVoiceIds: ["slate", "basalt"] });
		expect(set).toBeInstanceOf(Set);
		expect([...(set ?? [])]).toEqual(["slate", "basalt"]);
		expect(favouriteSet({ favouriteVoiceIds: [] })?.size).toBe(0);
	});

	test("starLabel names the voice", () => {
		expect(starLabel("Slate")).toBe("Favourite Slate");
	});

	test("starGlyph is a filled star when on and an outline when off", () => {
		expect(starGlyph(true)).toBe("★");
		expect(starGlyph(false)).toBe("☆");
	});
});
