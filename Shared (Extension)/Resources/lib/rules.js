// Exclusion rules: which domains / pages should NOT get the automatic default speed.
//
// A rule is { type: 'domain' | 'page', value: string, addedAt: number }.
//   domain — matches the host and all of its subdomains ("youtube.com" matches "m.youtube.com").
//            A leading "www." is ignored on both sides.
//   page   — matches one exact address (scheme + host + path + query; the #hash is ignored).
//
// Depends on lib/config.js.
(() => {
    const Y2x = (globalThis.Y2x = globalThis.Y2x || {});
    const { STORAGE_KEY } = Y2x.config;

    function parseHttpUrl(url) {
        try {
            const parsed = new URL(url);
            return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed : null;
        } catch {
            return null;
        }
    }

    function normalizeDomain(input) {
        let host = String(input || '').trim().toLowerCase();
        // Accept a full URL as well as a bare host.
        const parsed = parseHttpUrl(host.includes('://') ? host : `https://${host}`);
        if (!parsed || !parsed.hostname) return null;
        host = parsed.hostname.replace(/^www\./, '').replace(/\.$/, '');
        return host || null;
    }

    function normalizePage(input) {
        const parsed = parseHttpUrl(String(input || '').trim());
        if (!parsed) return null;
        parsed.hash = '';
        return parsed.toString();
    }

    function ruleMatches(rule, url) {
        if (rule.type === 'domain') {
            const host = normalizeDomain(url);
            return Boolean(host) && (host === rule.value || host.endsWith(`.${rule.value}`));
        }
        if (rule.type === 'page') {
            return normalizePage(url) === rule.value;
        }
        return false;
    }

    function findMatch(rules, url) {
        return rules.find((rule) => ruleMatches(rule, url)) || null;
    }

    function makeRule(type, input) {
        const value = type === 'domain' ? normalizeDomain(input) : type === 'page' ? normalizePage(input) : null;
        return value ? { type, value, addedAt: Date.now() } : null;
    }

    const sameRule = (a, b) => a.type === b.type && a.value === b.value;

    // ---- storage ----

    async function load() {
        const stored = await browser.storage.local.get(STORAGE_KEY);
        const rules = stored[STORAGE_KEY];
        return Array.isArray(rules) ? rules : [];
    }

    async function save(rules) {
        await browser.storage.local.set({ [STORAGE_KEY]: rules });
    }

    async function add(rule) {
        const rules = await load();
        if (!rules.some((r) => sameRule(r, rule))) {
            rules.push(rule);
            await save(rules);
        }
        return rules;
    }

    async function remove(rule) {
        const rules = (await load()).filter((r) => !sameRule(r, rule));
        await save(rules);
        return rules;
    }

    function onChange(callback) {
        browser.storage.onChanged.addListener((changes, area) => {
            if (area === 'local' && STORAGE_KEY in changes) {
                const rules = changes[STORAGE_KEY].newValue;
                callback(Array.isArray(rules) ? rules : []);
            }
        });
    }

    Y2x.rules = Object.freeze({
        parseHttpUrl,
        normalizeDomain,
        normalizePage,
        ruleMatches,
        findMatch,
        makeRule,
        sameRule,
        load,
        save,
        add,
        remove,
        onChange,
    });
})();
