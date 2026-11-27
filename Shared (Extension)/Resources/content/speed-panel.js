// The on-video overlay: one button per speed preset plus a close button.
// Pure DOM — knows nothing about storage or rules.
//
// The panel renders inside a shadow root with its own <style>, so:
//   - it is styled from the very first frame (a manifest-injected stylesheet can arrive after the
//     script, which showed unstyled buttons for a moment);
//   - the site's CSS (e.g. YouTube's button rules) can't restyle it.
(() => {
    const Y2x = (globalThis.Y2x = globalThis.Y2x || {});

    // The host element sits in the page; reset whatever the site's CSS might apply to a <div>.
    const HOST_STYLE = [
        'all: initial',
        'position: absolute',
        'top: 10px',
        'left: 10px',
        'z-index: 2147483647',
        'display: block',
        'pointer-events: auto',
    ].join(';');

    const PANEL_CSS = `
        .panel {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            padding: 8px;
            border-radius: 6px;
            background: rgba(0, 0, 0, 0.8);
            box-sizing: border-box;
            font: 13px/1.2 system-ui, -apple-system, sans-serif;
            /* Faded until hovered. --y2x-idle-opacity (inherits into the shadow root) lets a demo page
               show it fully opaque. */
            opacity: var(--y2x-idle-opacity, 0.3);
            transition: opacity 0.3s ease;
        }
        .panel:hover { opacity: 1; }
        button {
            all: unset;
            padding: 4px 6px;
            border-radius: 4px;
            background: #444;
            color: #fff;
            font-size: 13px;
            cursor: pointer;
        }
        button.active { background: #0aa; }
        button.close { font-size: 8px; align-self: flex-start; }
        button:focus-visible { outline: 2px solid #2ec4c4; outline-offset: 1px; }
    `;

    // Keeps the site's player from seeing interactions with the overlay (pause, seek, fullscreen…).
    const stop = (e) => e.stopPropagation();
    const swallow = (e) => {
        e.stopPropagation();
        e.preventDefault();
    };

    class SpeedPanel {
        constructor({ presets, onSelect, onClose }) {
            this.element = document.createElement('div');
            this.element.className = 'video-speed-controller';
            this.element.style.cssText = HOST_STYLE;

            const root = this.element.attachShadow({ mode: 'closed' });
            const style = document.createElement('style');
            style.textContent = PANEL_CSS;
            const panel = document.createElement('div');
            panel.className = 'panel';
            panel.setAttribute('role', 'group');
            panel.setAttribute('aria-label', 'Playback speed controls');
            root.append(style, panel);

            this.buttons = presets.map((rate) => {
                const btn = this.#button(`${rate}x`, `Set playback speed to ${rate}x`, () => onSelect(rate));
                btn.dataset.speed = String(rate);
                return btn;
            });
            const closeBtn = this.#button('×', 'Close speed controller', onClose);
            closeBtn.className = 'close';
            panel.append(...this.buttons, closeBtn);

            // Only stop propagation for press/release events: calling preventDefault on them can keep
            // some browsers from firing the click at all. The click itself is fully swallowed.
            for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'dblclick']) {
                this.element.addEventListener(type, stop);
            }
            this.element.addEventListener('click', swallow);
        }

        #button(text, label, action) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.textContent = text;
            btn.setAttribute('aria-label', label);
            btn.addEventListener('click', (e) => {
                swallow(e);
                action();
            });
            return btn;
        }

        setActive(rate) {
            for (const btn of this.buttons) {
                btn.classList.toggle('active', Math.abs(rate - Number(btn.dataset.speed)) < 0.01);
            }
        }

        // corner: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
        // x / y: distance in px from the corner's side edge / top-or-bottom edge.
        setPosition({ corner, x, y }) {
            const [vertical, horizontal] = corner.split('-');
            const style = this.element.style;
            style.top = vertical === 'top' ? `${y}px` : 'auto';
            style.bottom = vertical === 'bottom' ? `${y}px` : 'auto';
            style.left = horizontal === 'left' ? `${x}px` : 'auto';
            style.right = horizontal === 'right' ? `${x}px` : 'auto';
        }

        // Re-attaches the panel if the site's player re-rendered and dropped it.
        attachTo(container) {
            if (this.element.parentNode !== container) container.appendChild(this.element);
        }

        remove() {
            this.element.remove();
        }
    }

    Y2x.SpeedPanel = SpeedPanel;
})();
