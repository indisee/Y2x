// Start-speed picker: one button per speed preset, used by the popup and the options page.
// Writes the choice to settings; call the returned function with the current speed to update it.
// Depends on lib/config.js and lib/settings.js.
(() => {
    const Y2x = (globalThis.Y2x = globalThis.Y2x || {});

    function createSpeedPicker(container) {
        container.classList.add('segmented');
        container.setAttribute('role', 'radiogroup');
        if (!container.hasAttribute('aria-label')) container.setAttribute('aria-label', 'Start speed');

        const buttons = Y2x.config.SPEED_PRESETS.map((speed) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.setAttribute('role', 'radio');
            btn.textContent = `${speed}x`;
            btn.addEventListener('click', () => {
                Y2x.settings.setDefaultSpeed(speed).catch((error) => console.error('[Y2x] Could not save speed', error));
            });
            container.appendChild(btn);
            return { btn, speed };
        });

        return function showSelected(current) {
            for (const { btn, speed } of buttons) {
                const selected = speed === current;
                btn.setAttribute('aria-checked', String(selected));
                btn.tabIndex = selected ? 0 : -1;
            }
        };
    }

    Y2x.createSpeedPicker = createSpeedPicker;
})();
