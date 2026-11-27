// Options page: full list of exclusions, plus adding a site or page by hand.
(() => {
    const { config, rules: Rules, renderRuleList } = globalThis.Y2x;
    const $ = (id) => document.getElementById(id);

    const PLACEHOLDERS = {
        domain: 'youtube.com',
        page: 'https://www.youtube.com/watch?v=…',
    };

    function render(rules) {
        $('count').textContent = rules.length ? `(${rules.length})` : '';
        renderRuleList($('rules'), rules, {
            onRemove: (rule) => Rules.remove(rule),
            emptyText: 'Nothing excluded — every video starts at the default speed.',
        });
    }

    function showError(message) {
        $('add-error').textContent = message;
        $('add-error').hidden = !message;
    }

    $('intro').textContent =
        `Videos start at ${config.DEFAULT_SPEED}x everywhere except the sites and pages below. ` +
        'A site rule also covers its subdomains. The speed panel stays available everywhere.';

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

    Rules.onChange(render);
    Rules.load().then(render);
})();
