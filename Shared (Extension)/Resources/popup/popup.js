// Toolbar popup: exclude the current site / page from the automatic speed.
// The full list of exclusions lives on the options page ("All exclusions…").
(() => {
    const { config, rules: Rules } = globalThis.Y2x;
    const $ = (id) => document.getElementById(id);

    let currentUrl = null;
    let domainRule = null; // rule that would exclude the current site
    let pageRule = null; // rule that would exclude the current page

    function render(rules) {
        const status = $('status');

        if (!currentUrl) {
            status.textContent = 'Speed controls only work on web pages.';
            status.className = 'status off';
            $('toggles').hidden = true;
            $('excluded-mark').hidden = true;
            return;
        }

        const hasRule = (rule) => rules.some((r) => Rules.sameRule(r, rule));
        $('exclude-domain').checked = hasRule(domainRule);
        $('exclude-page').checked = hasRule(pageRule);
        $('toggles').hidden = false;

        const match = Rules.findMatch(rules, currentUrl);
        $('excluded-mark').hidden = !match;
        if (!match) {
            status.textContent = `Videos start at ${config.DEFAULT_SPEED}x here.`;
            status.className = 'status';
        } else {
            const reason = match.type === 'domain' ? `site ${match.value} is excluded` : 'this page is excluded';
            status.textContent = `No auto speed — ${reason}.`;
            status.className = 'status off';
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
        $('default-speed').textContent = `auto speed ${config.DEFAULT_SPEED}x`;

        const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
        if (tab && Rules.parseHttpUrl(tab.url)) {
            currentUrl = tab.url;
            domainRule = Rules.makeRule('domain', currentUrl);
            pageRule = Rules.makeRule('page', currentUrl);
            $('domain-name').textContent = domainRule.value;
        }

        bindToggle($('exclude-domain'), () => domainRule);
        bindToggle($('exclude-page'), () => pageRule);
        $('manage').addEventListener('click', () => {
            browser.runtime.openOptionsPage();
            window.close();
        });

        Rules.onChange(render);
        render(await Rules.load());
    }

    init().catch((error) => {
        console.error('[Y2x] Popup failed to load', error);
        $('status').textContent = 'Something went wrong loading Y2x.';
    });
})();
