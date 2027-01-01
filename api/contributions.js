// Reads the public contribution calendar from GitHub and returns it as JSON.
const USER = 'prajwalmrgowda';

module.exports = async (req, res) => {
  try {
    const r = await fetch(`https://github.com/users/${USER}/contributions`, {
      headers: { 'User-Agent': 'portfolio-site' }
    });
    if (!r.ok) throw new Error(`GitHub returned ${r.status}`);
    const html = await r.text();

    const counts = {};
    for (const m of html.matchAll(/<tool-tip[^>]*for="([^"]+)"[^>]*>([^<]*)<\/tool-tip>/g)) {
      const n = m[2].match(/^(\d+) contribution/);
      counts[m[1]] = n ? +n[1] : 0;
    }

    const contributions = [];
    for (const m of html.matchAll(/<td[^>]*class="ContributionCalendar-day"[^>]*>/g)) {
      const tag = m[0];
      const date = (tag.match(/data-date="(\d{4}-\d{2}-\d{2})"/) || [])[1];
      const id = (tag.match(/id="([^"]+)"/) || [])[1];
      const level = +((tag.match(/data-level="(\d)"/) || [])[1] || 0);
      if (date) contributions.push({ date, count: counts[id] || 0, level });
    }
    if (!contributions.length) throw new Error('No calendar found');
    contributions.sort((a, b) => a.date.localeCompare(b.date));

    const total = contributions.reduce((a, d) => a + d.count, 0);
    res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');
    res.status(200).json({ total: { lastYear: total }, contributions });
  } catch (e) {
    res.status(502).json({ error: 'Could not load contributions' });
  }
};
