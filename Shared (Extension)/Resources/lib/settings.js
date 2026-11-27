// User settings other than exclusions, and the per-site speed memory.
//
// browser.storage.local:
//   settings   — { defaultSpeed: number, rememberSiteSpeed: boolean,
//                  panelCorner: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right',
//                  panelOffsetX: px, panelOffsetY: px }
//   siteSpeeds    — { [site]: number }, the last speed picked on the panel per site
//   sitePositions — { [site]: { corner, x, y } }, panel positions saved for one site
//                   (site = host without "www.", as Y2x.rules.normalizeDomain returns it)
//
// Where the panel sits: the site's saved position if there is one, else the default from settings.
//
// Which speed a video starts at:
//   page excluded                              → none (auto speed off)
//   rememberSiteSpeed on and the site has one  → the remembered speed
//   otherwise                                  → defaultSpeed
//
// Depends on lib/config.js and lib/rules.js.
(() => {
    const Y2x = (globalThis.Y2x = globalThis.Y2x || {});
    const {
        DEFAULT_SPEED,
        SPEED_PRESETS,
        SETTINGS_KEY,
        SITE_SPEEDS_KEY,
        SITE_POSITIONS_KEY,
        PANEL_CORNERS,
        PANEL_POSITION,
        PANEL_MAX_OFFSET,
    } = Y2x.config;
    const Rules = Y2x.rules;

    const isValidSpeed = (value) => SPEED_PRESETS.includes(value);

    function normalizeOffset(value, fallback) {
        const n = Math.round(Number(value));
        return Number.isFinite(n) ? Math.min(Math.max(n, 0), PANEL_MAX_OFFSET) : fallback;
    }

    function normalizeSettings(stored) {
        const s = stored && typeof stored === 'object' ? stored : {};
        const speed = Number(s.defaultSpeed);
        return {
            defaultSpeed: isValidSpeed(speed) ? speed : DEFAULT_SPEED,
            rememberSiteSpeed: Boolean(s.rememberSiteSpeed),
            panelCorner: PANEL_CORNERS.includes(s.panelCorner) ? s.panelCorner : PANEL_POSITION.corner,
            panelOffsetX: normalizeOffset(s.panelOffsetX ?? PANEL_POSITION.x, PANEL_POSITION.x),
            panelOffsetY: normalizeOffset(s.panelOffsetY ?? PANEL_POSITION.y, PANEL_POSITION.y),
        };
    }

    const defaults = () => normalizeSettings(undefined);

    // A position object { corner, x, y }, with anything invalid replaced from `fallback`.
    function normalizePosition(p, fallback = PANEL_POSITION) {
        const pos = p && typeof p === 'object' ? p : {};
        return {
            corner: PANEL_CORNERS.includes(pos.corner) ? pos.corner : fallback.corner,
            x: normalizeOffset(pos.x ?? fallback.x, fallback.x),
            y: normalizeOffset(pos.y ?? fallback.y, fallback.y),
        };
    }

    const defaultPositionOf = (settings) => ({
        corner: settings.panelCorner,
        x: settings.panelOffsetX,
        y: settings.panelOffsetY,
    });

    function normalizeSitePositions(stored) {
        const result = {};
        if (stored && typeof stored === 'object') {
            for (const [site, pos] of Object.entries(stored)) result[site] = normalizePosition(pos);
        }
        return result;
    }

    function normalizeSiteSpeeds(stored) {
        const result = {};
        if (stored && typeof stored === 'object') {
            for (const [site, speed] of Object.entries(stored)) {
                if (isValidSpeed(Number(speed))) result[site] = Number(speed);
            }
        }
        return result;
    }

    // ---- settings ----

    async function load() {
        const stored = await browser.storage.local.get(SETTINGS_KEY);
        return normalizeSettings(stored[SETTINGS_KEY]);
    }

    async function update(changes) {
        const merged = { ...(await load()), ...changes };
        if (!isValidSpeed(merged.defaultSpeed)) throw new Error(`Unsupported speed: ${merged.defaultSpeed}`);
        await browser.storage.local.set({ [SETTINGS_KEY]: normalizeSettings(merged) });
    }

    const setDefaultSpeed = (speed) => update({ defaultSpeed: speed });
    const setRememberSiteSpeed = (enabled) => update({ rememberSiteSpeed: Boolean(enabled) });
    // Any of { corner, x, y }; out-of-range offsets are clamped to 0…PANEL_MAX_OFFSET.
    const setPanelPosition = ({ corner, x, y }) => {
        const changes = {};
        if (PANEL_CORNERS.includes(corner)) changes.panelCorner = corner;
        if (x !== undefined) changes.panelOffsetX = x;
        if (y !== undefined) changes.panelOffsetY = y;
        return update(changes);
    };

    function onChange(callback) {
        browser.storage.onChanged.addListener((changes, area) => {
            if (area === 'local' && SETTINGS_KEY in changes) {
                callback(normalizeSettings(changes[SETTINGS_KEY].newValue));
            }
        });
    }

    // ---- per-site speed memory ----

    async function loadSiteSpeeds() {
        const stored = await browser.storage.local.get(SITE_SPEEDS_KEY);
        return normalizeSiteSpeeds(stored[SITE_SPEEDS_KEY]);
    }

    async function rememberSiteSpeed(url, speed) {
        const site = Rules.normalizeDomain(url);
        if (!site || !isValidSpeed(speed)) return;
        const speeds = await loadSiteSpeeds();
        if (speeds[site] === speed) return;
        speeds[site] = speed;
        await browser.storage.local.set({ [SITE_SPEEDS_KEY]: speeds });
    }

    async function forgetSiteSpeeds() {
        await browser.storage.local.set({ [SITE_SPEEDS_KEY]: {} });
    }

    function onSiteSpeedsChange(callback) {
        browser.storage.onChanged.addListener((changes, area) => {
            if (area === 'local' && SITE_SPEEDS_KEY in changes) {
                callback(normalizeSiteSpeeds(changes[SITE_SPEEDS_KEY].newValue));
            }
        });
    }

    // ---- per-site panel positions ----

    async function loadSitePositions() {
        const stored = await browser.storage.local.get(SITE_POSITIONS_KEY);
        return normalizeSitePositions(stored[SITE_POSITIONS_KEY]);
    }

    async function saveSitePosition(url, position) {
        const site = Rules.normalizeDomain(url);
        if (!site) return;
        const positions = await loadSitePositions();
        positions[site] = normalizePosition(position);
        await browser.storage.local.set({ [SITE_POSITIONS_KEY]: positions });
    }

    async function forgetSitePosition(url) {
        const site = Rules.normalizeDomain(url);
        const positions = await loadSitePositions();
        if (!site || !(site in positions)) return;
        delete positions[site];
        await browser.storage.local.set({ [SITE_POSITIONS_KEY]: positions });
    }

    async function forgetSitePositions() {
        await browser.storage.local.set({ [SITE_POSITIONS_KEY]: {} });
    }

    // Makes `position` the default for every site, including this one (drops this site's own position).
    async function saveDefaultPosition(position, url) {
        await setPanelPosition(normalizePosition(position));
        if (url) await forgetSitePosition(url);
    }

    function onSitePositionsChange(callback) {
        browser.storage.onChanged.addListener((changes, area) => {
            if (area === 'local' && SITE_POSITIONS_KEY in changes) {
                callback(normalizeSitePositions(changes[SITE_POSITIONS_KEY].newValue));
            }
        });
    }

    // Returns { position, source: 'site' | 'default', site }.
    function resolvePanelPosition(url, { settings, sitePositions }) {
        const site = Rules.normalizeDomain(url);
        if (site && sitePositions && site in sitePositions) {
            return { position: sitePositions[site], source: 'site', site };
        }
        return { position: defaultPositionOf(settings), source: 'default', site };
    }

    // ---- resolution ----

    // Returns { speed, source } where source is 'excluded' | 'site' | 'default'; speed is null when excluded.
    function resolveStartSpeed(url, { rules, settings, siteSpeeds }) {
        const match = Rules.findMatch(rules, url);
        if (match) return { speed: null, source: 'excluded', match };
        const site = Rules.normalizeDomain(url);
        if (settings.rememberSiteSpeed && site && site in siteSpeeds) {
            return { speed: siteSpeeds[site], source: 'site', site };
        }
        return { speed: settings.defaultSpeed, source: 'default' };
    }

    Y2x.settings = Object.freeze({
        defaults,
        load,
        setDefaultSpeed,
        setRememberSiteSpeed,
        setPanelPosition,
        onChange,
        loadSiteSpeeds,
        rememberSiteSpeed,
        forgetSiteSpeeds,
        onSiteSpeedsChange,
        resolveStartSpeed,
        normalizePosition,
        loadSitePositions,
        saveSitePosition,
        forgetSitePosition,
        forgetSitePositions,
        saveDefaultPosition,
        onSitePositionsChange,
        resolvePanelPosition,
    });
})();
