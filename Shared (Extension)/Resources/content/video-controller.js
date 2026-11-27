// Speed logic for one <video>: the automatic start speed, the user's manual choice, and its panel.
// Depends on lib/config.js and content/speed-panel.js.
(() => {
    const Y2x = (globalThis.Y2x = globalThis.Y2x || {});
    const { SPEED_PRESETS, NORMAL_SPEED } = Y2x.config;

    const nearly = (a, b) => Math.abs(a - b) < 0.01;

    // Players whose controls sit in a higher stacking layer than the <video>'s own parent. The panel
    // goes into the player element itself, so it stays above those controls and stays clickable.
    const PLAYER_CONTAINERS = [
        '.html5-video-player', // YouTube: #movie_player; the video's parent has z-index 10, the controls 58–59
    ];

    function containerFor(video) {
        for (const selector of PLAYER_CONTAINERS) {
            const player = video.closest(selector);
            if (player) return player;
        }
        return video.parentElement;
    }

    class VideoController {
        // getStartSpeed:    () => number | null — the speed to start at; null when the page is excluded.
        // getPanelPosition: () => { corner, x, y } — where the panel sits inside the player.
        // onUserSpeed:      (rate) => void — the user picked a speed on the panel.
        // onClosed:         () => void — called once the user dismissed this controller.
        constructor(video, { getStartSpeed, getPanelPosition, onUserSpeed, onClosed }) {
            this.video = video;
            this.getStartSpeed = getStartSpeed;
            this.getPanelPosition = getPanelPosition;
            this.onUserSpeed = onUserSpeed;
            this.onClosed = onClosed;
            this.userRate = null; // set once the user picks a speed on the panel
            this.autoRate = null; // the speed we last applied automatically

            this.panel = new Y2x.SpeedPanel({
                presets: SPEED_PRESETS,
                onSelect: (rate) => this.setUserRate(rate),
                onClose: () => this.close(),
            });

            this.handlePlay = () => this.applyAutoSpeed();
            this.handleRateChange = () => this.panel.setActive(this.video.playbackRate);
            video.addEventListener('play', this.handlePlay, true);
            video.addEventListener('ratechange', this.handleRateChange);

            this.refreshPanelPosition();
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
            if (!this.setRate(rate)) return;
            this.userRate = rate;
            this.onUserSpeed(rate);
        }

        // On start and on every play: put the video at its start speed, unless the user chose one
        // or the page is excluded. Runs on play because sites (YouTube) reset the speed between videos.
        applyAutoSpeed() {
            if (this.userRate !== null) return;
            const speed = this.getStartSpeed();
            if (speed === null) return;
            if (!nearly(this.video.playbackRate, speed)) this.setRate(speed);
            this.autoRate = speed;
        }

        // Exclusions or settings changed while the page is open. Only touch the speed if it is still
        // the one we set automatically; a speed set by the user or the site stays.
        refreshAutoSpeed() {
            if (this.userRate !== null) return;
            const ours = this.autoRate === null || nearly(this.video.playbackRate, this.autoRate);
            if (!ours) return;

            const speed = this.getStartSpeed();
            if (speed !== null) {
                this.applyAutoSpeed();
            } else if (this.autoRate !== null) {
                // We sped it up automatically; undo that now that the page is excluded.
                this.setRate(NORMAL_SPEED);
                this.autoRate = null;
            }
        }

        refreshPanelPosition() {
            this.panel.setPosition(this.getPanelPosition());
        }

        ensurePanelAttached() {
            const container = containerFor(this.video);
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
