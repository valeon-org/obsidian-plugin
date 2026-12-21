import { type App, Modal, Notice, SearchComponent } from "obsidian";
import type { NarrationVoice, VoiceListResponse } from "../api/types";
import { filterVoices } from "../lib/voiceFilter";
import { defaultRowLabel, previewAriaLabel } from "../lib/voiceLabels";

/*
 * Modal for the "Choose narration voice" command. The first row resets to
 * the author's default (`null`); each voice row has its description, tags
 * and a play/stop button for the server-hosted preview. One audio element
 * serves every row and is stopped when the modal closes. A search box
 * above the list hides the voices that don't match (never the default
 * row); a preview keeps playing when the search hides its row.
 */
export class VoicePickerModal extends Modal {
	private audio: HTMLAudioElement | null = null;
	private playingId: string | null = null;
	private readonly buttons = new Map<string, HTMLButtonElement>();
	private readonly names = new Map<string, string>();
	private readonly rows = new Map<string, HTMLElement>();
	private emptyEl: HTMLElement | null = null;

	constructor(
		app: App,
		private readonly list: VoiceListResponse,
		private readonly current: string | undefined,
		private readonly onChoose: (voice: string | null) => void,
	) {
		super(app);
	}

	onOpen() {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.createEl("h2", { text: "Choose narration voice" });
		contentEl.createEl("p", {
			text: "Applies to this post's next narration. Publish to send it.",
			cls: "setting-item-description",
		});

		let search: SearchComponent | null = null;
		if (this.list.voices.length > 0) {
			search = new SearchComponent(
				contentEl.createDiv({ cls: "valeon-voice-search" }),
			).setPlaceholder("Search voices by name, accent or style");
			search.inputEl.setAttribute("aria-label", "Search voices");
			search.onChange((query) => {
				this.applySearch(query);
			});
		}

		const listEl = contentEl.createDiv({ cls: "valeon-voice-list" });

		const reset = listEl.createDiv({
			cls: `valeon-voice-row${this.current === undefined ? " is-current" : ""}`,
		});
		const resetMain = reset.createDiv({ cls: "valeon-voice-main" });
		resetMain.createDiv({
			cls: "valeon-voice-name",
			text: defaultRowLabel(this.list),
		});
		reset
			.createEl("button", { text: "Select" })
			.addEventListener("click", () => {
				this.choose(null);
			});

		for (const voice of this.list.voices) {
			this.renderVoice(listEl, voice);
		}
		this.emptyEl = listEl.createDiv({
			cls: "valeon-voice-empty setting-item-description",
		});
		this.emptyEl.hide();
		search?.inputEl.focus();
	}

	private applySearch(query: string) {
		const shown = new Set(
			filterVoices(this.list.voices, query).map((v) => v.id),
		);
		for (const [id, row] of this.rows) row.toggle(shown.has(id));
		if (!this.emptyEl) return;
		this.emptyEl.setText(`No voices match "${query.trim()}".`);
		this.emptyEl.toggle(shown.size === 0);
	}

	private renderVoice(listEl: HTMLElement, voice: NarrationVoice) {
		const row = listEl.createDiv({
			cls: `valeon-voice-row${this.current === voice.id ? " is-current" : ""}`,
		});
		this.rows.set(voice.id, row);
		const main = row.createDiv({ cls: "valeon-voice-main" });
		main.createDiv({ cls: "valeon-voice-name", text: voice.displayName });
		if (voice.description) {
			main.createDiv({
				cls: "valeon-voice-desc setting-item-description",
				text: voice.description,
			});
		}
		const tags = Object.values(voice.tags ?? {}).filter(
			(t): t is string => typeof t === "string" && t !== "",
		);
		if (tags.length > 0) {
			main.createDiv({
				cls: "valeon-voice-tags setting-item-description",
				text: tags.join(" · "),
			});
		}
		if (voice.previewUrl) {
			const url = voice.previewUrl;
			const play = row.createEl("button", {
				text: "▶",
				attr: { "aria-label": previewAriaLabel(voice.displayName, false) },
			});
			this.buttons.set(voice.id, play);
			this.names.set(voice.id, voice.displayName);
			play.addEventListener("click", () => {
				this.togglePreview(voice, url);
			});
		}
		row
			.createEl("button", { text: "Select", cls: "mod-cta" })
			.addEventListener("click", () => {
				this.choose(voice.id);
			});
	}

	private togglePreview(voice: NarrationVoice, url: string) {
		const id = voice.id;
		const wasPlaying = this.playingId === id;
		this.stopPreview();
		if (wasPlaying) return;
		const audio = this.audio ?? new Audio();
		this.audio = audio;
		audio.src = url;
		audio.onended = () => {
			this.stopPreview();
		};
		this.playingId = id;
		this.setButton(id, "■");
		audio.onerror = () => {
			this.failPreview(id);
		};
		void audio.play().catch((err: unknown) => {
			// A superseded play() rejects with AbortError; only reset if this
			// preview is still the current one.
			if (err instanceof DOMException && err.name === "AbortError") {
				if (this.playingId === id) this.stopPreview();
				return;
			}
			this.failPreview(id);
		});
	}

	private failPreview(id: string) {
		if (this.playingId !== id) return;
		this.stopPreview();
		new Notice(
			`Valeon: Couldn't play the ${this.names.get(id) ?? "voice"} preview.`,
		);
	}

	private stopPreview() {
		if (this.audio) {
			this.audio.pause();
			this.audio.onended = null;
			this.audio.onerror = null;
		}
		if (this.playingId) this.setButton(this.playingId, "▶");
		this.playingId = null;
	}

	private setButton(id: string, glyph: string) {
		const btn = this.buttons.get(id);
		if (!btn) return;
		btn.setText(glyph);
		btn.setAttribute(
			"aria-label",
			previewAriaLabel(this.names.get(id) ?? "voice", glyph === "■"),
		);
	}

	private choose(voice: string | null) {
		this.close();
		this.onChoose(voice);
	}

	onClose() {
		this.stopPreview();
		this.audio = null;
		this.buttons.clear();
		this.names.clear();
		this.rows.clear();
		this.emptyEl = null;
		this.contentEl.empty();
	}
}
