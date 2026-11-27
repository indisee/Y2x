// The on-video overlay: one button per speed preset plus a close button.
// Pure DOM — knows nothing about storage or rules.
(() => {
    const Y2x = (globalThis.Y2x = globalThis.Y2x || {});

    // Stops the site's player from reacting to clicks on our overlay (pause, fullscreen, etc.).
    const swallow = (e) => {
        e.stopPropagation();
        e.preventDefault();
    };

    class SpeedPanel {
        constructor({ presets, onSelect, onClose }) {
            this.element = document.createElement('div');
            this.element.className = 'video-speed-controller';
            this.element.setAttribute('role', 'group');
            this.element.setAttribute('aria-label', 'Playback speed controls');

            this.buttons = presets.map((rate) => {
                const btn = this.#button(`${rate}x`, `Set playback speed to ${rate}x`, () => onSelect(rate));
                btn.classList.add('video-speed-btn');
                btn.dataset.speed = String(rate);
                return btn;
            });

            const closeBtn = this.#button('×', 'Close speed controller', onClose);
            closeBtn.classList.add('half-height');

            this.element.append(...this.buttons, closeBtn);
            this.element.addEventListener('pointerdown', swallow);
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
