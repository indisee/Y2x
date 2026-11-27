// Toolbar popup: default start speed, per-site speed memory, panel position, and excluding the current
// site / page. The full exclusion list lives on the options page ("Settings…").
//
// Panel position edits are a live preview on the current tab only; nothing is stored until the user
// presses "Save for <site>" or "Save as default".
(() => {
    const { rules: Rules, settings: Settings, createSpeedPicker, createPositionPicker } = globalThis.Y2x;
    const $ = (id) => document.getElementById(id);

    const showSpeed = createSpeedPicker($('speed-choice'));

    let currentUrl = null;
    let currentSite = null;
    let tabId = null;

    // Unsaved position the user is previewing, or null when the panel shows the stored position.
    let draftPosition = null;
    const positionPicker = createPositionPicker($('position-picker'), {
        width: 120,
        onChange: (position) => {
            draftPosition = position;
            sendPreview(position);
            renderPosition();
        },
    });

    function sendPreview(position) {
        if (tabId === null) return;
        browser.tabs
            .sendMessage(tabId, { type: 'y2x:previewPanelPosition', position })
            .catch(() => {}); // no content script on this tab (e.g. a browser page)
    }

    function renderPosition() {
        const resolved = Settings.resolvePanelPosition(currentUrl || '', state);
        const dirty = draftPosition !== null;
        if (!dirty) positionPicker.show(resolved.position);

        $('position-actions').hidden = !dirty;
        $('save-site-position').hidden = !currentSite;
        $('save-site-position').textContent = `Save for ${currentSite}`;
        $('save-site-position').title = `Use this position on ${currentSite} only`;
        $('save-default-position').title = 'Use this position on every site';

        const useDefault = !dirty && resolved.source === 'site';
        $('use-default-position').hidden = !useDefault;
        $('position-note').textContent = dirty
            ? (tabId !== null ? 'Preview on this tab only — not saved.' : 'Not saved.')
            : useDefault
              ? `Saved for ${resolved.site}.`
              : 'Default for all sites.';
    }
    let domainRule = null; // rule that would exclude the current site
    let pageRule = null; // rule that would exclude the current page

    // Everything that decides the start speed; kept in sync with storage.
    const state = { rules: [], settings: null, siteSpeeds: {}, sitePositions: {} };

    function render() {
        const status = $('status');
        showSpeed(state.settings.defaultSpeed);
        $('remember-site-speed').checked = state.settings.rememberSiteSpeed;
        renderPosition();

        if (!currentUrl) {
            status.textContent = 'Speed controls only work on web pages.';
            status.className = 'status off';
            $('toggles').hidden = true;
            $('excluded-mark').hidden = true;
            return;
        }

        const hasRule = (rule) => state.rules.some((r) => Rules.sameRule(r, rule));
        $('exclude-domain').checked = hasRule(domainRule);
        $('exclude-page').checked = hasRule(pageRule);
        $('toggles').hidden = false;

        const start = Settings.resolveStartSpeed(currentUrl, state);
        $('excluded-mark').hidden = start.source !== 'excluded';
        if (start.source === 'excluded') {
            const reason = start.match.type === 'domain' ? `site ${start.match.value} is excluded` : 'this page is excluded';
            status.textContent = `No auto speed — ${reason}.`;
            status.className = 'status off';
        } else if (start.source === 'site') {
            status.textContent = `Videos start at ${start.speed}x here — your last speed on ${start.site}.`;
            status.className = 'status';
        } else {
            status.textContent = `Videos start at ${start.speed}x here.`;
            status.className = 'status';
        }
    }

    function bindToggle(checkbox, getRule) {
        checkbox.addEventListener('change', () => {
            const rule = getRule();
            (checkbox.checked ? Rules.add(rule) : Rules.remove(rule)).catch((error) => {
                console.error('[Y2x] Could not update exclusions', error);
                checkbox.checked = !checkbox.checked;
            });
        });
    }

    // Safari focuses the first control when the popup opens, which draws a focus ring
    // on the first checkbox. Drop that initial focus; Tab still works for keyboard users.
    function clearInitialFocus() {
        const blur = () => {
            if (document.activeElement && document.activeElement !== document.body) {
                document.activeElement.blur();
            }
        };
        blur();
        setTimeout(blur, 0);
        window.addEventListener('focus', blur, { once: true });
    }

    async function init() {
        clearInitialFocus();

        const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
        if (tab && Rules.parseHttpUrl(tab.url)) {
            currentUrl = tab.url;
            currentSite = Rules.normalizeDomain(currentUrl);
            tabId = tab.id ?? null;
            domainRule = Rules.makeRule('domain', currentUrl);
            pageRule = Rules.makeRule('page', currentUrl);
            $('domain-name').textContent = domainRule.value;
        }

        $('remember-site-speed').addEventListener('change', (e) => {
            Settings.setRememberSiteSpeed(e.target.checked).catch((error) => {
                console.error('[Y2x] Could not save setting', error);
                e.target.checked = !e.target.checked;
            });
        });
        const savePosition = (save) => async () => {
            if (!draftPosition) return;
            try {
                await save(draftPosition);
                draftPosition = null;
                render();
            } catch (error) {
                console.error('[Y2x] Could not save panel position', error);
            }
        };
        $('save-site-position').addEventListener('click', savePosition((p) => Settings.saveSitePosition(currentUrl, p)));
        $('save-default-position').addEventListener('click', savePosition((p) => Settings.saveDefaultPosition(p, currentUrl)));
        $('use-default-position').addEventListener('click', () => Settings.forgetSitePosition(currentUrl));

        bindToggle($('exclude-domain'), () => domainRule);
        bindToggle($('exclude-page'), () => pageRule);
        $('manage').addEventListener('click', () => {
            browser.runtime.openOptionsPage();
            window.close();
        });

        const update = (changes) => {
            Object.assign(state, changes);
            render();
        };
        Rules.onChange((rules) => update({ rules }));
        Settings.onChange((settings) => update({ settings }));
        Settings.onSiteSpeedsChange((siteSpeeds) => update({ siteSpeeds }));
        Settings.onSitePositionsChange((sitePositions) => update({ sitePositions }));

        const [rules, settings, siteSpeeds, sitePositions] = await Promise.all([
            Rules.load(),
            Settings.load(),
            Settings.loadSiteSpeeds(),
            Settings.loadSitePositions(),
        ]);
        update({ rules, settings, siteSpeeds, sitePositions });
    }

    init().catch((error) => {
        console.error('[Y2x] Popup failed to load', error);
        $('status').textContent = 'Something went wrong loading Y2x.';
    });
})();
