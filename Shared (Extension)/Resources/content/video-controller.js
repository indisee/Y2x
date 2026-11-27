// Speed logic for one <video>: the automatic default speed, the user's manual choice, and its panel.
// Depends on lib/config.js and content/speed-panel.js.
(() => {
    const Y2x = (globalThis.Y2x = globalThis.Y2x || {});
    const { SPEED_PRESETS, DEFAULT_SPEED, NORMAL_SPEED } = Y2x.config;

    const nearly = (a, b) => Math.abs(a - b) < 0.01;

    class VideoController {
        // isAutoSpeedAllowed: () => boolean — false when the current page is excluded.
        // onClosed: () => void — called once the user dismissed this controller.
        constructor(video, { isAutoSpeedAllowed, onClosed }) {
            this.video = video;
            this.isAutoSpeedAllowed = isAutoSpeedAllowed;
            this.onClosed = onClosed;
            this.userRate = null; // set once the user picks a speed on the panel

            this.panel = new Y2x.SpeedPanel({
                presets: SPEED_PRESETS,
                onSelect: (rate) => this.setUserRate(rate),
                onClose: () => this.close(),
            });

            this.handlePlay = () => this.applyAutoSpeed();
            this.handleRateChange = () => this.panel.setActive(this.video.playbackRate);
            video.addEventListener('play', this.handlePlay, true);
            video.addEventListener('ratechange', this.handleRateChange);

            this.ensurePanelAttached();
            this.applyAutoSpeed();
            this.handleRateChange();
        }

        // Browsers cap playbackRate differently (Chromium throws above 16x), so failures are expected.
        setRate(rate) {
            try {
                this.video.playbackRate = rate;
                return true;
            } catch (error) {
                console.warn(`[Y2x] Could not set playback rate to ${rate}x`, error);
                return false;
            }
        }

        setUserRate(rate) {
            if (this.setRate(rate)) this.userRate = rate;
        }

        // Puts the video at the default speed — unless the user chose one, or the page is excluded.
        applyAutoSpeed() {
            if (this.userRate !== null || !this.isAutoSpeedAllowed()) return;
            if (!nearly(this.video.playbackRate, DEFAULT_SPEED)) this.setRate(DEFAULT_SPEED);
        }

        // Called when the exclusion rules change while the page is open.
        onRulesChanged() {
            if (this.userRate !== null) return;
            if (this.isAutoSpeedAllowed()) {
                this.applyAutoSpeed();
            } else if (nearly(this.video.playbackRate, DEFAULT_SPEED)) {
                // We sped it up automatically; undo that now that the page is excluded.
                this.setRate(NORMAL_SPEED);
            }
        }

        ensurePanelAttached() {
            const container = this.video.parentElement;
            if (!container) return;
            if (getComputedStyle(container).position === 'static') {
                container.style.position = 'relative';
            }
            this.panel.attachTo(container);
        }

        // The × button: remove the panel and stop touching this video's speed at all.
        close() {
            this.destroy();
            this.onClosed();
        }

        destroy() {
            this.video.removeEventListener('play', this.handlePlay, true);
            this.video.removeEventListener('ratechange', this.handleRateChange);
            this.panel.remove();
        }
    }

    Y2x.VideoController = VideoController;
})();
