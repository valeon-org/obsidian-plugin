/** The slice of HTMLAudioElement the preview player uses. */
export type PreviewAudio = {
	src: string;
	onended: ((ev: Event) => unknown) | null;
	onerror: ((ev: Event | string) => unknown) | null;
	play(): Promise<void>;
	pause(): void;
};

/*
 * Play/stop state for the voice picker's previews: one audio element for
 * every row, at most one preview playing. Kept free of Obsidian so the
 * click sequences can be tested; the modal renders through `onChange`
 * and reports failures through `onFail`.
 */
export class VoicePreviewPlayer {
	private audio: PreviewAudio | null = null;
	private playingId: string | null = null;

	constructor(
		private readonly createAudio: () => PreviewAudio,
		private readonly hooks: {
			onChange: (id: string, playing: boolean) => void;
			onFail: (id: string) => void;
		},
	) {}

	get playing(): string | null {
		return this.playingId;
	}

	toggle(id: string, url: string) {
		const wasPlaying = this.playingId === id;
		this.stop();
		if (wasPlaying) return;
		const audio = this.audio ?? this.createAudio();
		this.audio = audio;
		audio.src = url;
		audio.onended = () => {
			this.stop();
		};
		this.playingId = id;
		this.hooks.onChange(id, true);
		audio.onerror = () => {
			this.fail(id);
		};
		void audio.play().catch((err: unknown) => {
			// A superseded play() rejects with AbortError; only reset if this
			// preview is still the current one.
			if (err instanceof DOMException && err.name === "AbortError") {
				if (this.playingId === id) this.stop();
				return;
			}
			this.fail(id);
		});
	}

	stop() {
		if (this.audio) {
			this.audio.pause();
			this.audio.onended = null;
			this.audio.onerror = null;
		}
		if (this.playingId) this.hooks.onChange(this.playingId, false);
		this.playingId = null;
	}

	/** Stop and drop the audio element (the modal is closing). */
	dispose() {
		this.stop();
		this.audio = null;
	}

	private fail(id: string) {
		if (this.playingId !== id) return;
		this.stop();
		this.hooks.onFail(id);
	}
}
