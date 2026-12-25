// 2026 Wrapped: Instagram public profile lookup.
// Calls Apify's instagram-profile-scraper actor server-side so the token
// never reaches the browser. Free-plan credit covers ~1,900 lookups/month.
//
// One actor run returns the whole public profile (bio, latest posts,
// highlights, ...), so we pass the useful parts through at no extra cost.
// Contact fields (email / phone / WhatsApp), account ids and related
// profiles are deliberately never forwarded.
const ACTOR = 'apify~instagram-profile-scraper';
// Cost guardrails (free tiers only): week-long edge cache, negative cache,
// per-instance rate limit, and a hard per-run charge cap on Apify.
// Apify Free has no card and no overage: credit exhausted = runs blocked,
// never billed. Vercel Hobby likewise pauses instead of charging.
const hits = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < 60000);
  arr.push(now);
  hits.set(ip, arr);
  if (hits.size > 5000) hits.clear();
  return arr.length > 20;
}

function str(v, max) {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  return s ? s.slice(0, max || 300) : null;
}
function httpsUrl(v) {
  const s = str(v, 4096);
  return s && /^https:\/\//.test(s) ? s : null;
}
function numOf(obj, keys) {
  for (const k of keys) {
    const v = obj && obj[k];
    if (typeof v === 'number' && Number.isFinite(v)) return v;
    if (v && typeof v === 'object' && typeof v.count === 'number') return v.count;
  }
  return null;
}
function pickPost(p) {
  if (!p || typeof p !== 'object') return null;
  const image =
    httpsUrl(p.displayUrl) ||
    httpsUrl(p.thumbnailUrl) ||
    httpsUrl(p.imageUrl) ||
    (Array.isArray(p.images) ? httpsUrl(p.images[0]) : null);
  const hashtags = Array.isArray(p.hashtags)
    ? p.hashtags.filter((h) => typeof h === 'string').slice(0, 12).map((h) => h.replace(/^#/, '').slice(0, 60))
    : [];
  return {
    type: str(p.type, 24),
    caption: str(p.caption, 280),
    hashtags,
    url: httpsUrl(p.url),
    image,
    likes: numOf(p, ['likesCount', 'likeCount', 'likes']),
    comments: numOf(p, ['commentsCount', 'commentCount', 'comments']),
    views: numOf(p, ['videoViewCount', 'videoPlayCount', 'playCount', 'views']),
    timestamp: str(p.timestamp, 40),
    location: str(p.locationName, 80),
    alt: str(p.alt, 160),
  };
}
function pickPosts(list, max) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, max).map(pickPost).filter(Boolean);
}
function pickHighlights(item) {
  const raw = item.highlights || item.highlightReels || item.highlight_reels;
  const covers = [];
  if (Array.isArray(raw)) {
    for (const h of raw.slice(0, 8)) {
      if (!h || typeof h !== 'object') continue;
      const cover =
        httpsUrl(h.coverUrl) ||
        httpsUrl(h.coverImageUrl) ||
        httpsUrl(h.imageUrl) ||
        httpsUrl(h.thumbnailUrl) ||
        (h.coverMedia && httpsUrl(h.coverMedia.croppedImageVersion && h.coverMedia.croppedImageVersion.url));
      covers.push({ title: str(h.title || h.name, 40), cover });
    }
  }
  const count = numOf(item, ['highlightReelCount', 'highlightsCount', 'highlightCount']);
  return { count: count != null ? count : covers.length || null, covers };
}
function pickLinks(item) {
  const links = [];
  if (Array.isArray(item.externalUrls)) {
    for (const l of item.externalUrls.slice(0, 4)) {
      if (!l || typeof l !== 'object') continue;
      const url = httpsUrl(l.url) || httpsUrl(l.href);
      if (url) links.push({ title: str(l.title, 60), url });
    }
  }
  const single = httpsUrl(item.externalUrl) || httpsUrl(item.external_url);
  if (single && !links.some((l) => l.url === single)) links.unshift({ title: null, url: single });
  return links;
}

function pick(item) {
  if (!item || typeof item !== 'object') return null;
  const highlights = pickHighlights(item);
  return {
    username: item.username || null,
    name: str(item.fullName || item.full_name, 80),
    bio: str(item.biography || item.bio, 300),
    followers: numOf(item, ['followersCount', 'followerCount', 'followers', 'edge_followed_by']),
    following: numOf(item, ['followsCount', 'followingCount', 'following', 'edge_follow']),
    posts: numOf(item, ['postsCount', 'mediaCount', 'posts', 'edge_owner_to_timeline_media']),
    // HD first: the plain profilePicUrl is a 150px thumbnail, too small
    // for the story slide and the 1080x1920 PNG. Signed CDN URLs run
    // 600+ chars — never truncate them, the signature breaks (403).
    avatar:
      httpsUrl(item.profilePicUrlHD) ||
      httpsUrl(item.profile_pic_url_hd) ||
      httpsUrl(item.profilePicUrl) ||
      httpsUrl(item.profile_pic_url),
    avatarThumb: httpsUrl(item.profilePicUrl) || httpsUrl(item.profile_pic_url),
    verified: !!item.verified,
    private: !!item.private,
    isBusiness: !!(item.isBusinessAccount || item.is_business_account),
    category: str(item.businessCategoryName || item.categoryName || item.category, 80),
    links: pickLinks(item),
    highlightCount: highlights.count,
    highlights: highlights.covers,
    latestPosts: pickPosts(item.latestPosts || item.posts || item.media, 12),
    latestVideos: pickPosts(item.latestIgtvVideos || item.latestVideos || item.reels, 6),
  };
}

export default async function handler(req, res) {
  // Public, read-only data with no credentials: allow any origin so the
  // fetch also works from the Muse share link, not only GitHub Pages.
  // The day-long edge cache below is what protects the Apify credit.
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();

  const ip = String(req.headers['x-forwarded-for'] || 'unknown').split(',')[0].trim();
  if (rateLimited(ip)) return res.status(429).json({ error: 'slow_down' });
  const raw = String(req.query.u || '').trim().replace(/^@/, '').toLowerCase();
  if (!/^[A-Za-z0-9._]{1,30}$/.test(raw)) {
    return res.status(400).json({ error: 'invalid_username' });
  }
  const token = process.env.APIFY_TOKEN;
  if (!token) return res.status(503).json({ error: 'not_configured' });

  try {
    const r = await fetch(
      `https://api.apify.com/v2/acts/${ACTOR}/run-sync-get-dataset-items?token=${token}&timeout=50&maxTotalChargeUsd=0.02`,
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
      // Negative-cache misses too, so typo spam cannot burn credit.
      res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
      return res.status(404).json({ error: 'not_found_or_private' });
    }
    // Cache at the edge for a week: repeat lookups cost nothing.
    res.setHeader('Cache-Control', 'public, s-maxage=604800, stale-while-revalidate=2592000');
    return res.status(200).json(profile);
  } catch (e) {
    return res.status(502).json({ error: 'upstream' });
  }
}
