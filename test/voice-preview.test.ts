/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { type PreviewAudio, VoicePreviewPlayer } from "../src/lib/voicePreview";

/*
 * A stand-in for HTMLAudioElement. As in a browser, pause() (and loading a
 * new src) rejects every pending play() promise with an AbortError, but the
 * rejection is delivered in a later task, not synchronously, so several
 * clicks handled within one task all run before any rejection arrives.
 * `settle()` delivers the queued rejections.
 */
class FakeAudio implements PreviewAudio {
	src = "";
	onended: ((ev: Event) => unknown) | null = null;
	onerror: ((ev: Event | string) => unknown) | null = null;
	private pending: Array<(err: unknown) => void> = [];
	private queued: Array<() => void> = [];

	play(): Promise<void> {
		return new Promise<void>((_resolve, reject) => {
			this.pending.push(reject);
		});
	}

	pause() {
		const rejects = this.pending;
		this.pending = [];
		for (const reject of rejects) {
			this.queued.push(() => {
				reject(new DOMException("play() was interrupted", "AbortError"));
			});
		}
	}

	async settle() {
		const tasks = this.queued;
		this.queued = [];
		for (const task of tasks) task();
		// Let the rejection handlers run.
		await new Promise((r) => setTimeout(r, 0));
	}
}

function setup() {
	const audio = new FakeAudio();
	const failed: string[] = [];
	const player = new VoicePreviewPlayer(() => audio, {
		onChange: () => {},
		onFail: (id) => {
			failed.push(id);
		},
	});
	return { audio, player, failed };
}

describe("VoicePreviewPlayer", () => {
	test("play, then stop on the same button", async () => {
		const { audio, player } = setup();
		player.toggle("a", "a.mp3");
		expect(player.playing).toBe("a");
		player.toggle("a", "a.mp3");
		await audio.settle();
		expect(player.playing).toBeNull();
	});

	test("switching voices keeps the new preview", async () => {
		const { audio, player, failed } = setup();
		player.toggle("a", "a.mp3");
		player.toggle("b", "b.mp3");
		await audio.settle();
		expect(player.playing).toBe("b");
		expect(audio.src).toBe("b.mp3");
		expect(failed).toEqual([]);
	});

	test("a third click within one task keeps the fresh preview (play, stop, play)", async () => {
		const { audio, player, failed } = setup();
		player.toggle("a", "a.mp3");
		player.toggle("a", "a.mp3");
		player.toggle("a", "a.mp3");
		await audio.settle();
		expect(player.playing).toBe("a");
		expect(failed).toEqual([]);
	});

	test("a third click within one task keeps the fresh preview (a, b, a)", async () => {
		const { audio, player, failed } = setup();
		player.toggle("a", "a.mp3");
		player.toggle("b", "b.mp3");
		player.toggle("a", "a.mp3");
		await audio.settle();
		expect(player.playing).toBe("a");
		expect(audio.src).toBe("a.mp3");
		expect(failed).toEqual([]);
	});

	test("an error on the current preview stops it and reports it", () => {
		const { audio, player, failed } = setup();
		player.toggle("a", "a.mp3");
		audio.onerror?.("error");
		expect(player.playing).toBeNull();
		expect(failed).toEqual(["a"]);
	});

	test("a non-abort play() rejection on a superseded preview is ignored", async () => {
		const audio = new FakeAudio();
		const rejects: Array<(e: unknown) => void> = [];
		audio.play = () =>
			new Promise<void>((_r, reject) => {
				rejects.push(reject);
			});
		const failed: string[] = [];
		const player = new VoicePreviewPlayer(() => audio, {
			onChange: () => {},
			onFail: (id) => failed.push(id),
		});
		player.toggle("a", "a.mp3");
		player.toggle("a", "a.mp3");
		player.toggle("a", "a.mp3");
		rejects[0]?.(new DOMException("unsupported", "NotSupportedError"));
		await new Promise((r) => setTimeout(r, 0));
		expect(player.playing).toBe("a");
		expect(failed).toEqual([]);
	});

	test("ending stops the preview", () => {
		const { audio, player } = setup();
		player.toggle("a", "a.mp3");
		audio.onended?.(new Event("ended"));
		expect(player.playing).toBeNull();
	});
});
