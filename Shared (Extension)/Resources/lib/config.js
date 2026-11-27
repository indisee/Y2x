// Shared constants. Loaded as a classic script by the content script, popup and options page.
(() => {
    const Y2x = (globalThis.Y2x = globalThis.Y2x || {});

    Y2x.config = Object.freeze({
        SPEED_PRESETS: Object.freeze([1, 1.5, 2, 50]),
        DEFAULT_SPEED: 1.5, // used until the user picks another default speed in settings
        NORMAL_SPEED: 1,
        PANEL_CORNERS: Object.freeze(['top-left', 'top-right', 'bottom-left', 'bottom-right']),
        PANEL_POSITION: Object.freeze({ corner: 'top-left', x: 10, y: 10 }), // default; offsets in px
        PANEL_MAX_OFFSET: 2000,
        STORAGE_KEY: 'exclusions',
        SETTINGS_KEY: 'settings',
        SITE_SPEEDS_KEY: 'siteSpeeds',
        SITE_POSITIONS_KEY: 'sitePositions',
    });
})();
