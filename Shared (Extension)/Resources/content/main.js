// Content script entry point: finds videos on the page and keeps one VideoController per video.
// Depends on lib/config.js, lib/rules.js, content/speed-panel.js, content/video-controller.js.
(() => {
    const { rules: Rules, VideoController } = globalThis.Y2x;

    const controllers = new Map(); // HTMLVideoElement -> VideoController
    const closedVideos = new WeakSet(); // videos the user dismissed with ×
    let exclusionRules = [];

    // Evaluated on every check, so SPA navigation (URL change without reload) is picked up.
    const isAutoSpeedAllowed = () => !Rules.findMatch(exclusionRules, location.href);

    function attach(video) {
        if (controllers.has(video) || closedVideos.has(video) || !video.parentElement) return;
        const controller = new VideoController(video, {
            isAutoSpeedAllowed,
            onClosed: () => {
                controllers.delete(video);
                closedVideos.add(video);
            },
        });
        controllers.set(video, controller);
    }

    function sync() {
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

    Rules.onChange((rules) => {
        exclusionRules = rules;
        controllers.forEach((controller) => controller.onRulesChanged());
    });

    // Load rules before the first attach, so excluded pages never get sped up even briefly.
    Rules.load()
        .catch((error) => {
            console.warn('[Y2x] Could not load exclusions', error);
            return [];
        })
        .then((rules) => {
            exclusionRules = rules;
            sync();
            new MutationObserver(scheduleSync).observe(document.documentElement, {
                childList: true,
                subtree: true,
            });
        });
})();
