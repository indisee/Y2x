// Panel-position picker: a small 16:9 "video" where a click on a quarter picks the corner, with a mini
// panel showing the result, plus horizontal / vertical offset fields. Used by the popup and options page.
// Purely a UI control: it reports changes through onChange and never touches storage.
// Depends on lib/config.js.
(() => {
    const Y2x = (globalThis.Y2x = globalThis.Y2x || {});
    const { PANEL_CORNERS, PANEL_MAX_OFFSET } = Y2x.config;

    const CORNER_LABELS = {
        'top-left': 'Top left',
        'top-right': 'Top right',
        'bottom-left': 'Bottom left',
        'bottom-right': 'Bottom right',
    };

    // The preview stands for a video this wide; the mini panel and offsets are scaled to match.
    const PREVIEW_VIDEO_WIDTH = 640;

    // The mini panel is drawn this much larger than true scale so its labels stay recognisable;
    // offsets still use true scale.
    const MINI_PANEL_ZOOM = 1.6;

    // A scaled-down copy of the real on-video panel (content/speed-panel.js): dark box with one labelled
    // chip per speed preset (the default one highlighted) and a small close button.
    function buildMiniPanel(scale) {
        const px = (n) => `${(n * scale).toFixed(2)}px`;
        const mini = document.createElement('span');
        mini.className = 'mini-panel';
        mini.setAttribute('aria-hidden', 'true');
        Object.assign(mini.style, { padding: px(8), gap: px(6), borderRadius: px(6) });

        const chipStyle = { padding: `${px(4)} ${px(6)}`, borderRadius: px(4), fontSize: px(13) };
        for (const speed of Y2x.config.SPEED_PRESETS) {
            const chip = document.createElement('span');
            chip.className = 'mini-chip';
            chip.textContent = `${speed}x`;
            if (speed === Y2x.config.DEFAULT_SPEED) chip.classList.add('active');
            Object.assign(chip.style, chipStyle);
            mini.appendChild(chip);
        }
        const close = document.createElement('span');
        close.className = 'mini-chip';
        close.textContent = '×';
        Object.assign(close.style, { ...chipStyle, fontSize: px(8) });
        mini.appendChild(close);
        return mini;
    }

    // width: preview width in px. onChange({ corner, x, y }) fires on every edit.
    function createPositionPicker(container, { width = 192, onChange }) {
        const height = Math.round((width * 9) / 16);
        let current = null;

        container.classList.add('position-picker');
        container.innerHTML = `
            <div class="corner-picker" role="radiogroup" aria-label="Panel corner"
                 style="width:${width}px;height:${height}px"></div>
            <div class="offsets">
                <label><span class="offset-label" data-axis="x"></span>
                    <input type="number" data-axis="x" min="0" max="${PANEL_MAX_OFFSET}" step="1" inputmode="numeric"> px</label>
                <label><span class="offset-label" data-axis="y"></span>
                    <input type="number" data-axis="y" min="0" max="${PANEL_MAX_OFFSET}" step="1" inputmode="numeric"> px</label>
            </div>`;

        const board = container.querySelector('.corner-picker');
        const cornerButtons = PANEL_CORNERS.map((corner) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.setAttribute('role', 'radio');
            btn.setAttribute('aria-label', CORNER_LABELS[corner]);
            btn.dataset.corner = corner;
            btn.addEventListener('click', () => emit({ corner }));
            board.appendChild(btn);
            return btn;
        });
        const mini = buildMiniPanel((width / PREVIEW_VIDEO_WIDTH) * MINI_PANEL_ZOOM);
        board.appendChild(mini);

        const inputs = {
            x: container.querySelector('input[data-axis="x"]'),
            y: container.querySelector('input[data-axis="y"]'),
        };
        const labels = {
            x: container.querySelector('.offset-label[data-axis="x"]'),
            y: container.querySelector('.offset-label[data-axis="y"]'),
        };
        for (const axis of ['x', 'y']) {
            inputs[axis].addEventListener('input', () => {
                const value = inputs[axis].value.trim();
                if (value === '') return;
                const n = Math.min(Math.max(Math.round(Number(value)), 0), PANEL_MAX_OFFSET);
                if (Number.isFinite(n)) emit({ [axis]: n });
            });
            // Show the clamped value once the user leaves the field.
            inputs[axis].addEventListener('blur', () => current && show(current));
        }

        function emit(change) {
            const next = { ...current, ...change };
            show(next);
            onChange(next);
        }

        // Displays a position; does not fire onChange.
        function show(position) {
            current = { ...position };
            const { corner, x, y } = current;
            const [vertical, horizontal] = corner.split('-');

            for (const btn of cornerButtons) {
                const selected = btn.dataset.corner === corner;
                btn.setAttribute('aria-checked', String(selected));
                btn.tabIndex = selected ? 0 : -1;
            }
            labels.x.textContent = horizontal === 'left' ? 'From left' : 'From right';
            labels.y.textContent = vertical === 'top' ? 'From top' : 'From bottom';
            // Don't overwrite a field while the user is typing in it.
            if (document.activeElement !== inputs.x) inputs.x.value = x;
            if (document.activeElement !== inputs.y) inputs.y.value = y;

            // Offsets scaled as if the video were PREVIEW_VIDEO_WIDTH px wide, kept inside the preview.
            const scale = width / PREVIEW_VIDEO_WIDTH;
            const px = (value, max) => `${Math.min(Math.round(value * scale), max)}px`;
            const maxX = width - mini.offsetWidth - 2 || width - 46;
            const maxY = height - mini.offsetHeight - 2 || height - 14;
            mini.style.top = vertical === 'top' ? px(y, maxY) : 'auto';
            mini.style.bottom = vertical === 'bottom' ? px(y, maxY) : 'auto';
            mini.style.left = horizontal === 'left' ? px(x, maxX) : 'auto';
            mini.style.right = horizontal === 'right' ? px(x, maxX) : 'auto';
        }

        return { show };
    }

    Y2x.createPositionPicker = createPositionPicker;
})();
