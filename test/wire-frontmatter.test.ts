/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { withVoiceClear } from "../src/lib/wire-frontmatter";

describe("withVoiceClear", () => {
	test("linked note without voice sends null", () => {
		expect(withVoiceClear({ title: "T" }, "p1").voice).toBeNull();
	});
	test("unlinked note without voice sends nothing", () => {
		expect(withVoiceClear({ title: "T" }, undefined)).not.toHaveProperty(
			"voice",
		);
	});
	test("a note with voice sends it, linked or not", () => {
		expect(withVoiceClear({ voice: "slate" }, "p1").voice).toBe("slate");
		expect(withVoiceClear({ voice: "slate" }, undefined).voice).toBe("slate");
	});
});
