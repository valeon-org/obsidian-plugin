/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { FavouriteStars } from "../src/lib/favouriteStars";

/** A send whose replies the test resolves or rejects by hand. */
function controlledSend() {
	const calls: {
		voice: string;
		favourite: boolean;
		resolve: (ids: string[]) => void;
		reject: (err: unknown) => void;
	}[] = [];
	const send = (voice: string, favourite: boolean) =>
		new Promise<string[]>((resolve, reject) => {
			calls.push({ voice, favourite, resolve, reject });
		});
	return { send, calls };
}

function setup(initial: string[] = []) {
	const { send, calls } = controlledSend();
	const errors: string[] = [];
	let redraws = 0;
	const stars = new FavouriteStars(new Set(initial), send, {
		redraw: () => {
			redraws += 1;
		},
		failed: (message) => {
			errors.push(message);
		},
	});
	return { stars, calls, errors, redraws: () => redraws };
}

describe("FavouriteStars", () => {
	test("a click sends the next state and is busy until the reply", async () => {
		const { stars, calls } = setup(["slate"]);
		const done = stars.toggle("basalt");
		expect(stars.busy).toBe(true);
		expect(calls.map((c) => [c.voice, c.favourite])).toEqual([
			["basalt", true],
		]);
		calls[0]?.resolve(["slate", "basalt"]);
		await done;
		expect(stars.busy).toBe(false);
		expect(stars.isOn("basalt")).toBe(true);
		expect(stars.isOn("slate")).toBe(true);
	});

	test("unstarring sends false", async () => {
		const { stars, calls } = setup(["slate"]);
		const done = stars.toggle("slate");
		expect(calls[0]?.favourite).toBe(false);
		calls[0]?.resolve([]);
		await done;
		expect(stars.isOn("slate")).toBe(false);
	});

	test("every star follows the reply, which may prune others", async () => {
		const { stars, calls } = setup(["slate", "linen"]);
		const done = stars.toggle("basalt");
		calls[0]?.resolve(["linen", "basalt"]);
		await done;
		expect(stars.isOn("slate")).toBe(false);
		expect(stars.isOn("linen")).toBe(true);
		expect(stars.isOn("basalt")).toBe(true);
	});

	test("a click while a request is in flight is ignored, so no reply can be stale", async () => {
		const { stars, calls } = setup([]);
		const first = stars.toggle("slate");
		const second = stars.toggle("basalt");
		await second;
		expect(calls).toHaveLength(1);
		calls[0]?.resolve(["slate"]);
		await first;
		expect(stars.isOn("slate")).toBe(true);
		expect(stars.isOn("basalt")).toBe(false);
		// Free again: the next click is sent.
		const third = stars.toggle("basalt");
		expect(calls).toHaveLength(2);
		calls[1]?.resolve(["slate", "basalt"]);
		await third;
		expect(stars.isOn("basalt")).toBe(true);
	});

	test("a failure keeps the stars, reports the message and frees the stars", async () => {
		const { stars, calls, errors } = setup(["slate"]);
		const done = stars.toggle("basalt");
		calls[0]?.reject(
			new Error("You can have up to 20 favourite voices. Remove one first."),
		);
		await done;
		expect(errors).toEqual([
			"You can have up to 20 favourite voices. Remove one first.",
		]);
		expect(stars.isOn("basalt")).toBe(false);
		expect(stars.isOn("slate")).toBe(true);
		expect(stars.busy).toBe(false);
	});

	test("redraws when it turns busy and again when the reply lands", async () => {
		const { stars, calls, redraws } = setup([]);
		const done = stars.toggle("slate");
		expect(redraws()).toBe(1);
		calls[0]?.resolve(["slate"]);
		await done;
		expect(redraws()).toBe(2);
	});

	test("a redraw that throws once leaves the stars usable", async () => {
		const { send, calls } = controlledSend();
		let throwNext = true;
		const errors: string[] = [];
		const stars = new FavouriteStars(new Set(), send, {
			redraw: () => {
				if (throwNext) {
					throwNext = false;
					throw new Error("redraw failed");
				}
			},
			failed: (message) => {
				errors.push(message);
			},
		});
		await stars.toggle("slate").catch(() => {});
		expect(stars.busy).toBe(false);
		expect(errors).toEqual(["redraw failed"]);
		const next = stars.toggle("slate");
		expect(calls.map((c) => c.voice)).toEqual(["slate"]);
		calls[0]?.resolve(["slate"]);
		await next;
		expect(stars.isOn("slate")).toBe(true);
		expect(stars.busy).toBe(false);
	});
});
