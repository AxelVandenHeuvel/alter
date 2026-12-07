/** Playback that starts within this long of the user's own click or key press is theirs. */
const GESTURE_MS = 1000;

/**
 * Stops videos and audio that start on their own. Playback that starts right after the user clicks
 * or presses a key on the page (a play button, a video's own space bar) plays; anything else is
 * paused straight away. Only new playback is stopped: turning the rule on doesn't pause what's
 * already playing.
 *
 * Chrome's own record of user activation can't tell: it counts loading a page from the address bar
 * as one, so it's the clicks and key presses on this page that count, as they happen.
 */
export class AutoplayBlocker {
  private on = false;
  private lastGesture = -Infinity;

  constructor(private readonly doc: Document) {}

  set(on: boolean): void {
    if (on === this.on) return;
    this.on = on;
    // 'play' doesn't bubble; listening while it goes down the tree catches every element's.
    const listen = on ? this.doc.addEventListener.bind(this.doc) : this.doc.removeEventListener.bind(this.doc);
    listen('play', this.onPlay, true);
    listen('pointerdown', this.onGesture, true);
    listen('keydown', this.onGesture, true);
  }

  private onGesture = (event: Event): void => {
    if (event.isTrusted) this.lastGesture = performance.now();
  };

  private onPlay = (event: Event): void => {
    const media = event.target;
    if (!(media instanceof HTMLMediaElement)) return;
    if (performance.now() - this.lastGesture < GESTURE_MS) return;
    media.pause();
  };
}
