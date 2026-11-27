// Options page: start speed, per-site speed memory, panel position, and the full list of exclusions.
(() => {
    const { rules: Rules, settings: Settings, renderRuleList, createSpeedPicker, createPositionPicker } = globalThis.Y2x;
    const $ = (id) => document.getElementById(id);

    const PLACEHOLDERS = {
        domain: 'youtube.com',
        page: 'https://www.youtube.com/watch?v=…',
    };

    // ---- start speed ----

    const showSpeed = createSpeedPicker($('speed-choice'));

    $('remember-site-speed').addEventListener('change', (e) => {
        Settings.setRememberSiteSpeed(e.target.checked);
    });
    $('forget-site-speeds').addEventListener('click', () => Settings.forgetSiteSpeeds());

    // ---- default panel position (saved right away; per-site positions are set from the popup) ----

    const positionPicker = createPositionPicker($('position-picker'), {
        width: 192,
        onChange: debounce((position) => Settings.setPanelPosition(position), 250),
    });

    function debounce(fn, ms) {
        let timer = null;
        return (...args) => {
            clearTimeout(timer);
            timer = setTimeout(() => fn(...args), ms);
        };
    }

    function renderPosition(settings) {
        positionPicker.show({ corner: settings.panelCorner, x: settings.panelOffsetX, y: settings.panelOffsetY });
    }

    $('forget-site-positions').addEventListener('click', () => Settings.forgetSitePositions());

    function renderSitePositions(sitePositions) {
        const sites = Object.keys(sitePositions);
        $('site-positions').hidden = sites.length === 0;
        $('site-positions-text').textContent =
            sites.length === 1 ? `${sites[0]} has its own position.` : `${sites.length} sites have their own position.`;
    }

    function renderSettings(settings) {
        showSpeed(settings.defaultSpeed);
        $('remember-site-speed').checked = settings.rememberSiteSpeed;
        renderPosition(settings);
    }

    function renderSiteSpeeds(siteSpeeds) {
        const sites = Object.keys(siteSpeeds);
        $('site-speeds').hidden = sites.length === 0;
        $('site-speeds-text').textContent =
            sites.length === 1 ? `Remembered for ${sites[0]} (${siteSpeeds[sites[0]]}x).` : `Remembered for ${sites.length} sites.`;
    }

    // ---- exclusions ----

    function renderRules(rules) {
        $('count').textContent = rules.length ? `(${rules.length})` : '';
        renderRuleList($('rules'), rules, {
            onRemove: (rule) => Rules.remove(rule),
            emptyText: 'Nothing excluded.',
        });
    }

    function showError(message) {
        $('add-error').textContent = message;
        $('add-error').hidden = !message;
    }

    $('intro').textContent =
        'No automatic speed on these sites and pages. A site rule also covers its subdomains. ' +
        'The speed panel stays available everywhere.';

    $('add-type').addEventListener('change', () => {
        $('add-value').placeholder = PLACEHOLDERS[$('add-type').value];
        showError('');
    });

    $('add-form').addEventListener('submit', async (event) => {
        event.preventDefault();
        const type = $('add-type').value;
        const rule = Rules.makeRule(type, $('add-value').value);
        if (!rule) {
            showError(type === 'domain' ? 'Enter a site, like youtube.com.' : 'Enter a full address starting with https://.');
            return;
        }
        showError('');
        await Rules.add(rule);
        $('add-value').value = '';
    });

    Rules.onChange(renderRules);
    Settings.onChange(renderSettings);
    Settings.onSiteSpeedsChange(renderSiteSpeeds);
    Settings.onSitePositionsChange(renderSitePositions);
    Rules.load().then(renderRules);
    Settings.load().then(renderSettings);
    Settings.loadSiteSpeeds().then(renderSiteSpeeds);
    Settings.loadSitePositions().then(renderSitePositions);
})();
