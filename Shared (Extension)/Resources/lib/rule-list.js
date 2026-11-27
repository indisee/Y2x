// Renders the list of exclusion rules with a remove button per rule. Used by the popup and options page.
// Depends on lib/config.js and lib/rules.js.
(() => {
    const Y2x = (globalThis.Y2x = globalThis.Y2x || {});

    // Shows a page rule without the scheme, e.g. "youtube.com/watch?v=abc".
    function displayValue(rule) {
        if (rule.type !== 'page') return rule.value;
        return rule.value.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
    }

    function renderRuleList(container, rules, { onRemove, emptyText = 'No exclusions yet.' }) {
        container.replaceChildren();

        if (rules.length === 0) {
            const empty = document.createElement('p');
            empty.className = 'rule-list-empty';
            empty.textContent = emptyText;
            container.appendChild(empty);
            return;
        }

        const list = document.createElement('ul');
        list.className = 'rule-list';

        const sorted = [...rules].sort((a, b) => a.type.localeCompare(b.type) || a.value.localeCompare(b.value));
        for (const rule of sorted) {
            const item = document.createElement('li');
            item.className = 'rule';

            const kind = document.createElement('span');
            kind.className = `rule-kind rule-kind-${rule.type}`;
            kind.textContent = rule.type === 'domain' ? 'Site' : 'Page';

            const value = document.createElement('span');
            value.className = 'rule-value';
            value.textContent = displayValue(rule);
            value.title = rule.value;

            const removeBtn = document.createElement('button');
            removeBtn.type = 'button';
            removeBtn.className = 'rule-remove';
            removeBtn.textContent = '×';
            removeBtn.setAttribute('aria-label', `Remove ${displayValue(rule)}`);
            removeBtn.addEventListener('click', () => onRemove(rule));

            item.append(kind, value, removeBtn);
            list.appendChild(item);
        }
        container.appendChild(list);
    }

    Y2x.renderRuleList = renderRuleList;
})();
