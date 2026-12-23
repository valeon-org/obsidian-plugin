import { type App, Modal, Notice, SearchComponent } from "obsidian";
import type { NarrationVoice, VoiceListResponse } from "../api/types";
import { FavouriteStars } from "../lib/favouriteStars";
import { favouriteSet, starGlyph, starLabel } from "../lib/voiceFavourites";
import { filterVoices } from "../lib/voiceFilter";
import { defaultRowLabel, previewAriaLabel } from "../lib/voiceLabels";
import { VoicePreviewPlayer } from "../lib/voicePreview";

/*
 * Modal for the "Choose narration voice" command. The first row resets to
 * the author's default (`null`); each voice row has its description, tags
 * and a play/stop button for the server-hosted preview. One audio element
 * serves every row and is stopped when the modal closes. A search box
 * above the list hides the voices that don't match (never the default
 * row); a preview keeps playing when the search hides its row.
 *
 * With `onFavourite`, and a list that carries `favouriteVoiceIds` (a site
 * with favourite voices), each voice row also has a star (★ on, ☆ off)
 * before Select, driven by `FavouriteStars`. A click asks the site to
 * change it; until the reply every star is busy (`aria-disabled`, focus
 * kept) and further clicks are ignored, then every star is redrawn from the
 * returned favourites (the site may have pruned others); a failure shows a
 * notice. A star never selects a voice. Rows are never re-rendered or reordered while the modal
 * is open: the site lists favourites first, so the next "Choose narration
 * voice" shows the new order.
 */
export class VoicePickerModal extends Modal {
	private readonly preview = new VoicePreviewPlayer(() => new Audio(), {
		onChange: (id, playing) => {
			this.setButton(id, playing);
		},
		onFail: (id) => {
			new Notice(
				`Valeon: Couldn't play the ${this.names.get(id) ?? "voice"} preview.`,
			);
		},
	});
	private readonly buttons = new Map<string, HTMLButtonElement>();
	private readonly names = new Map<string, string>();
	private readonly rows = new Map<string, HTMLElement>();
	private readonly stars = new Map<string, HTMLButtonElement>();
	private emptyEl: HTMLElement | null = null;
	/** The stars' state, or null when stars aren't shown. */
	private readonly favourites: FavouriteStars | null;

	constructor(
		app: App,
		private readonly list: VoiceListResponse,
		private readonly current: string | undefined,
		private readonly onChoose: (voice: string | null) => void,
		onFavourite?: (voice: string, favourite: boolean) => Promise<string[]>,
	) {
		super(app);
		const initial = onFavourite ? favouriteSet(list) : null;
		this.favourites =
			onFavourite && initial
				? new FavouriteStars(initial, onFavourite, {
						redraw: () => {
							this.redrawStars();
						},
						failed: (message) => {
							new Notice(
								`Valeon: Couldn't update your favourite voices — ${message}`,
							);
						},
					})
				: null;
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
				this.preview.toggle(voice.id, url);
			});
		}
		if (this.favourites) {
			const star = row.createEl("button", {
				cls: "clickable-icon valeon-voice-star",
				attr: { "aria-label": starLabel(voice.displayName) },
			});
			this.stars.set(voice.id, star);
			this.drawStar(voice.id);
			star.addEventListener("click", () => {
				void this.favourites?.toggle(voice.id);
			});
		}
		row
			.createEl("button", { text: "Select", cls: "mod-cta" })
			.addEventListener("click", () => {
				this.choose(voice.id);
			});
	}

	private drawStar(id: string) {
		const star = this.stars.get(id);
		if (!star || !this.favourites) return;
		const on = this.favourites.isOn(id);
		star.setText(starGlyph(on));
		star.setAttribute("aria-pressed", String(on));
		star.toggleClass("is-favourite", on);
		// aria-disabled, not `disabled`: a disabled button drops keyboard
		// focus, and the star just clicked should keep it.
		star.setAttribute("aria-disabled", String(this.favourites.busy));
		star.toggleClass("is-busy", this.favourites.busy);
	}

	private redrawStars() {
		for (const id of this.stars.keys()) this.drawStar(id);
	}

	private setButton(id: string, playing: boolean) {
		const btn = this.buttons.get(id);
		if (!btn) return;
		btn.setText(playing ? "■" : "▶");
		btn.setAttribute(
			"aria-label",
			previewAriaLabel(this.names.get(id) ?? "voice", playing),
		);
	}

	private choose(voice: string | null) {
		this.close();
		this.onChoose(voice);
	}

	onClose() {
		this.preview.dispose();
		this.buttons.clear();
		this.names.clear();
		this.rows.clear();
		this.stars.clear();
		this.emptyEl = null;
		this.contentEl.empty();
	}
}
