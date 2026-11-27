// Shared constants. Loaded as a classic script by the content script, popup and options page.
(() => {
    const Y2x = (globalThis.Y2x = globalThis.Y2x || {});

    Y2x.config = Object.freeze({
        SPEED_PRESETS: Object.freeze([1, 1.5, 2, 50]),
        DEFAULT_SPEED: 1.5,
        NORMAL_SPEED: 1,
        STORAGE_KEY: 'exclusions',
    });
})();
