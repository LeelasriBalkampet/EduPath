const {curatedResources}=require('./discovery.cjs');
const catalogue = [
    { match: /data structure|algorithm|array|linked list|stack|queue|tree|graph|sorting|searching|complexity|hashing/i, title: 'OpenDSA — data structures and algorithms', url: 'https://opendsa-server.cs.vt.edu/ODSA/Books/Everything/html/', type: 'article' },
    { match: /data structure|algorithm|sorting|tree|graph/i, title: 'VisuAlgo — algorithm visualizations', url: 'https://visualgo.net/en', type: 'practice' },
    { match: /database|sql|dbms|join/i, title: 'PostgreSQL tutorial', url: 'https://www.postgresql.org/docs/current/tutorial.html', type: 'article' },
    { match: /web|javascript|html|css|react/i, title: 'MDN Learn web development', url: 'https://developer.mozilla.org/en-US/docs/Learn_web_development', type: 'article' },
    { match: /react/i, title: 'React — Learn', url: 'https://react.dev/learn', type: 'article' },
    { match: /python/i, title: 'The Python tutorial', url: 'https://docs.python.org/3/tutorial/', type: 'article' },
    { match: /java\b|polymorphism|oop/i, title: 'Learn Java — language basics', url: 'https://dev.java/learn/', type: 'article' },
    { match: /machine learning|artificial intelligence|neural network|regression/i, title: 'Google Machine Learning Crash Course', url: 'https://developers.google.com/machine-learning/crash-course', type: 'article' },
    { match: /operating system|process scheduling|virtual memory/i, title: 'Operating Systems: Three Easy Pieces', url: 'https://pages.cs.wisc.edu/~remzi/OSTEP/', type: 'article' },
    { match: /computer networks|networking|tcp|http/i, title: 'Computer Networking: Principles, Protocols and Practice', url: 'https://www.computer-networking.info/', type: 'article' },
    { match: /software engineering|git|version control/i, title: 'Pro Git book', url: 'https://git-scm.com/book/en/v2', type: 'article' },
    { match: /cloud computing|aws/i, title: 'AWS Skill Builder', url: 'https://skillbuilder.aws/', type: 'article' },
    { match: /cyber security|cybersecurity|web security/i, title: 'OWASP Web Security Testing Guide', url: 'https://owasp.org/www-project-web-security-testing-guide/', type: 'article' }
];
const cache = new Map();
const search = (topic, kind = 'video', activity = '') => {
    let phrase = [String(topic).slice(0,100).toWellFormed(), String(activity).slice(0,85).toWellFormed(), kind === 'practice' ? 'practice problems exercises' : 'tutorial'].filter(Boolean).join(' ');
    // The course resource schema bounds titles and URLs, including URL-encoded regional text.
    const suffix = kind === 'practice' ? ' practice problems exercises' : ' tutorial';
    if (phrase.length > 175 || encodeURIComponent(phrase).length > 1750) {
        const words = Array.from(phrase);
        while (words.length && (words.join('').length > 140 || encodeURIComponent(words.join('')).length > 1500)) words.pop();
        phrase = words.join('').trim() + suffix;
    }
    return { title: ((kind === 'video' ? 'YouTube search: ' : 'Web search: ') + phrase).slice(0, 200),
        url: kind === 'video' ? 'https://www.youtube.com/results?search_query=' + encodeURIComponent(phrase)
            : 'https://www.google.com/search?q=' + encodeURIComponent(phrase),
        type: kind, sourceType: 'search', description: 'Search results, not an individually verified lesson.' };
};
// Only static catalogue URLs are fetched; never fetch an arbitrary AI/user URL or follow redirects.
async function checkCatalogue(url, fetcher = fetch) {
    if (!catalogue.some(c => c.url === url)) return false;
    const now = Date.now();
    const previous = cache.get(url);
    if (fetcher === fetch && previous && previous.until > now) return previous.ok;
    let ok = false;
    try {
        const response = await fetcher(url, { method: 'GET', redirect: 'manual', signal: AbortSignal.timeout(3500) });
        ok = response.status >= 200 && response.status < 300 && /text\/html|application\/xhtml/i.test(response.headers.get('content-type') || '');
        await response.body?.cancel();
    } catch { /* network failure: use labelled search */ }
    if (fetcher === fetch) cache.set(url, { ok, until: now + (ok ? 3600000 : 300000) });
    return ok;
}
async function resourcesFor(topic, activity = '', fetcher = fetch) {
    if(fetcher===fetch){const editorial=curatedResources(topic,activity);if(editorial.length)return editorial;}
    const hits = catalogue.filter(c => c.match.test(topic)).slice(0, 2);
    const valid = (await Promise.all(hits.map(async ({ match, ...c }) => await checkCatalogue(c.url, fetcher) ?
        { ...c, sourceType: 'checked', description: 'Catalogue page reachable when checked; review relevance before study.' } : null))).filter(Boolean);
    return [...valid.slice(0, 1), ...(valid.length ? [] : [search(topic, 'article', activity)]), search(topic, 'video', activity)];
}
function safeHttps(url) {
    try { const u = new URL(url); return u.protocol === 'https:' && !u.username && !u.password; } catch { return false; }
}
function presentLegacyResource(r, topic, activity = '') {
    const obj = typeof r.toObject === 'function' ? r.toObject() : { ...r };
    if (['checked','search','manual','curated'].includes(obj.sourceType) && safeHttps(obj.url)) return obj;
    return { ...obj, ...search(topic, obj.type === 'video' ? 'video' : 'article', activity), completed: obj.completed || false };
}
function presentPlanDays(plan) {
    const topic = plan.weakTopics?.[0] || 'Computer science';
    return plan.learningPlan.map(day => ({ ...day.toObject(), resources: day.resources.map(r => presentLegacyResource(r, topic, day.activity)) }));
}
function presentAdditional(plan) {
    return plan.additionalResources.map(r => presentLegacyResource(r, plan.weakTopics?.[0] || 'Computer science'));
}
module.exports = { resourcesFor, search, checkCatalogue, safeHttps, presentLegacyResource, presentPlanDays, presentAdditional };
