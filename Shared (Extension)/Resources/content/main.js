// Content script entry point: finds videos on the page and keeps one VideoController per video.
// Depends on lib/config.js, lib/rules.js, lib/settings.js, content/speed-panel.js, content/video-controller.js.
(() => {
    const { rules: Rules, settings: Settings, VideoController } = globalThis.Y2x;

    const controllers = new Map(); // HTMLVideoElement -> VideoController
    const closedVideos = new WeakSet(); // videos the user dismissed with ×

    // --- One live copy per page.
    // Reloading or rebuilding the extension injects this script again into tabs that are already
    // open, while the old copy's panels (and possibly the old copy itself) stay in the page. So a new
    // copy tells older ones to shut down, then removes any panels still left — including ones from
    // older versions, whose stylesheet is gone and which show up as rows of unstyled buttons.
    const TAKEOVER_EVENT = 'y2x:takeover';
    const PANEL_SELECTOR = '.video-speed-controller';
    let observer = null;
    let stopped = false;

    function shutdown() {
        if (stopped) return;
        stopped = true;
        observer?.disconnect();
        controllers.forEach((controller) => controller.destroy());
        controllers.clear();
        document.removeEventListener(TAKEOVER_EVENT, onTakeover);
    }

    // Fired by a newer copy. Dispatch is synchronous, so our own announcement is skipped by the flag.
    let announcing = false;
    function onTakeover() {
        if (!announcing) shutdown();
    }

    // After the extension is reloaded, this copy can't reach it anymore (no storage, no messages).
    function extensionAlive() {
        try {
            return Boolean(browser.runtime && browser.runtime.id);
        } catch {
            return false;
        }
    }

    announcing = true;
    document.dispatchEvent(new Event(TAKEOVER_EVENT));
    announcing = false;
    document.addEventListener(TAKEOVER_EVENT, onTakeover);
    document.querySelectorAll(PANEL_SELECTOR).forEach((leftover) => leftover.remove());

    // Everything that decides the start speed; kept in sync with storage.
    const state = { rules: [], settings: null, siteSpeeds: {}, sitePositions: {} };

    // Unsaved panel position sent by the popup while the user adjusts it; wins until saved or reload.
    let previewPosition = null;

    // Evaluated on every check, so SPA navigation (URL change without reload) is picked up.
    const getStartSpeed = () => Settings.resolveStartSpeed(location.href, state).speed;
    const getPanelPosition = () =>
        previewPosition || Settings.resolvePanelPosition(location.href, state).position;

    function onUserSpeed(rate) {
        if (!state.settings.rememberSiteSpeed) return;
        Settings.rememberSiteSpeed(location.href, rate).catch((error) =>
            console.warn('[Y2x] Could not remember the speed for this site', error),
        );
    }

    function attach(video) {
        if (controllers.has(video) || closedVideos.has(video) || !video.parentElement) return;
        const controller = new VideoController(video, {
            getStartSpeed,
            getPanelPosition,
            onUserSpeed,
            onClosed: () => {
                controllers.delete(video);
                closedVideos.add(video);
            },
        });
        controllers.set(video, controller);
    }

    function sync() {
        if (stopped) return;
        if (!extensionAlive()) {
            shutdown();
            return;
        }
        for (const [video, controller] of controllers) {
            if (video.isConnected) {
                controller.ensurePanelAttached();
            } else {
                controller.destroy();
                controllers.delete(video);
            }
        }
        document.querySelectorAll('video').forEach(attach);
    }

    // DOM mutations come in bursts; coalesce them into one sync. setTimeout rather than
    // requestAnimationFrame, because rAF is paused in background tabs where videos may autoplay.
    let syncScheduled = false;
    function scheduleSync() {
        if (syncScheduled) return;
        syncScheduled = true;
        setTimeout(() => {
            syncScheduled = false;
            sync();
        }, 50);
    }

    function updateState(changes) {
        Object.assign(state, changes);
        // A saved position (for this site or as the default) replaces the popup's preview.
        if ('settings' in changes || 'sitePositions' in changes) previewPosition = null;
        controllers.forEach((controller) => {
            controller.refreshPanelPosition();
            controller.refreshAutoSpeed();
        });
    }

    Rules.onChange((rules) => updateState({ rules }));
    Settings.onChange((settings) => updateState({ settings }));
    Settings.onSiteSpeedsChange((siteSpeeds) => updateState({ siteSpeeds }));
    Settings.onSitePositionsChange((sitePositions) => updateState({ sitePositions }));

    // Live preview from the popup's "Panel position" controls. Not stored.
    browser.runtime.onMessage.addListener((message) => {
        if (!message || message.type !== 'y2x:previewPanelPosition') return;
        previewPosition = Settings.normalizePosition(message.position);
        controllers.forEach((controller) => controller.refreshPanelPosition());
    });

    const warnAndUse = (fallback) => (error) => {
        console.warn('[Y2x] Could not load stored data', error);
        return fallback;
    };

    // Load everything before the first attach, so videos never start at the wrong speed even briefly.
    Promise.all([
        Rules.load().catch(warnAndUse([])),
        Settings.load().catch(warnAndUse(Settings.defaults())),
        Settings.loadSiteSpeeds().catch(warnAndUse({})),
        Settings.loadSitePositions().catch(warnAndUse({})),
    ]).then(([rules, settings, siteSpeeds, sitePositions]) => {
        if (stopped) return; // a newer copy took over while storage was loading
        Object.assign(state, { rules, settings, siteSpeeds, sitePositions });
        sync();
        if (stopped) return;
        observer = new MutationObserver(scheduleSync);
        observer.observe(document.documentElement, {
            childList: true,
            subtree: true,
        });
    });
})();
