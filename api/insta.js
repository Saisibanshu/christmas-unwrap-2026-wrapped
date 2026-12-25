// 2026 Wrapped: Instagram public profile lookup.
// Calls Apify's instagram-profile-scraper actor server-side so the token
// never reaches the browser. Free-plan credit covers ~1,900 lookups/month.
const ACTOR = 'apify~instagram-profile-scraper';

function pick(item) {
  if (!item || typeof item !== 'object') return null;
  const num = (...keys) => {
    for (const k of keys) {
      const v = item[k];
      if (typeof v === 'number' && Number.isFinite(v)) return v;
      if (v && typeof v === 'object' && typeof v.count === 'number') return v.count;
    }
    return null;
  };
  return {
    username: item.username || null,
    name: item.fullName || item.full_name || null,
    followers: num('followersCount', 'followerCount', 'followers', 'edge_followed_by'),
    following: num('followsCount', 'followingCount', 'following', 'edge_follow'),
    posts: num('postsCount', 'mediaCount', 'posts', 'edge_owner_to_timeline_media'),
    avatar: item.profilePicUrl || item.profilePicUrlHD || item.profile_pic_url || null,
    verified: !!item.verified,
    private: !!item.private,
  };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', 'https://saimohantyy.github.io');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();

  const raw = String(req.query.u || '').trim().replace(/^@/, '');
  if (!/^[A-Za-z0-9._]{1,30}$/.test(raw)) {
    return res.status(400).json({ error: 'invalid_username' });
  }
  const token = process.env.APIFY_TOKEN;
  if (!token) return res.status(503).json({ error: 'not_configured' });

  try {
    const r = await fetch(
      `https://api.apify.com/v2/acts/${ACTOR}/run-sync-get-dataset-items?token=${token}&timeout=50`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usernames: [raw] }),
      }
    );
    if (!r.ok) return res.status(502).json({ error: 'upstream', status: r.status });
    const items = await r.json();
    const profile = pick(Array.isArray(items) ? items[0] : null);
    if (!profile || profile.followers == null) {
      return res.status(404).json({ error: 'not_found_or_private' });
    }
    // Cache at the edge for a day: repeat lookups cost nothing.
    res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800');
    return res.status(200).json(profile);
  } catch (e) {
    return res.status(502).json({ error: 'upstream' });
  }
}
