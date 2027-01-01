// Reads the public repository list from GitHub and returns it as JSON.
// Visitors don't use up their own GitHub request limit this way.
const USER = 'prajwalmrgowda';

const text = s => s
  .replace(/<[^>]+>/g, '')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ').trim();
const pick = (block, re) => { const m = block.match(re); return m ? text(m[1]) : null; };

module.exports = async (req, res) => {
  try {
    const r = await fetch(`https://github.com/${USER}?tab=repositories&type=source`, {
      headers: { 'User-Agent': 'portfolio-site' }
    });
    if (!r.ok) throw new Error(`GitHub returned ${r.status}`);
    const html = await r.text();

    const repos = [];
    for (const [block] of html.matchAll(/<li[^>]*itemprop="owns"[\s\S]*?<\/li>/g)) {
      const name = pick(block, /itemprop="name codeRepository"[^>]*>([\s\S]*?)<\/a>/);
      if (!name || /Public archive/.test(block)) continue;
      repos.push({
        name,
        description: pick(block, /itemprop="description"[^>]*>([\s\S]*?)<\/p>/),
        language: pick(block, /itemprop="programmingLanguage"[^>]*>([\s\S]*?)<\/span>/),
        html_url: `https://github.com/${USER}/${encodeURIComponent(name)}`,
        pushed_at: pick(block, /<relative-time[^>]*datetime="([^"]+)"/),
        stargazers_count: +(pick(block, /\/stargazers"[^>]*>([\s\S]*?)<\/a>/) || '0').replace(/,/g, '') || 0
      });
    }
    if (!repos.length) throw new Error('No repositories found');
    repos.sort((a, b) => (b.pushed_at || '').localeCompare(a.pushed_at || ''));

    res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');
    res.status(200).json(repos);
  } catch (e) {
    res.status(502).json({ error: 'Could not load repositories' });
  }
};
