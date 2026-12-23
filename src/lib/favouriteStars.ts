// The voice picker's favourite stars, without the DOM: which voices are
// favourites, whether a change is in flight, and what a click does. No
// `obsidian` import, so it is tested without the Obsidian module.
//
// One change at a time: while a request is in flight every star is busy
// and a click is ignored. The site serialises the writes and each reply is
// the whole list as of that write, so with one request at a time the reply
// is always the latest state. (Concurrent requests with a sequence number
// would keep the last reply sent, which need not be the last write.)

export class FavouriteStars {
	private ids: Set<string>;
	private inFlight = false;

	constructor(
		initial: Set<string>,
		private readonly send: (
			voice: string,
			favourite: boolean,
		) => Promise<string[]>,
		private readonly hooks: {
			/** Redraw every star (after `busy` or the favourites change). */
			redraw: () => void;
			/** A change failed; the message is the site's or the error's. */
			failed: (message: string) => void;
		},
	) {
		this.ids = new Set(initial);
	}

	get busy(): boolean {
		return this.inFlight;
	}

	isOn(voice: string): boolean {
		return this.ids.has(voice);
	}

	/** Star or unstar `voice`; ignored while another change is in flight. */
	async toggle(voice: string): Promise<void> {
		if (this.inFlight) return;
		this.inFlight = true;
		try {
			// Inside the try, so a failed redraw can't leave the stars busy.
			this.hooks.redraw();
			this.ids = new Set(await this.send(voice, !this.ids.has(voice)));
		} catch (err) {
			this.hooks.failed(err instanceof Error ? err.message : String(err));
		} finally {
			this.inFlight = false;
			this.hooks.redraw();
		}
	}
}
