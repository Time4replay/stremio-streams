const { addonBuilder, getRouter } = require('stremio-addon-sdk');
const express = require('express');
const https = require('https');
const http = require('http');

const PORT = process.env.PORT || 7003;
const BASE_URL = process.env.RENDER_EXTERNAL_URL || `http://localhost:${PORT}`;

// ─── Helpers ──────────────────────────────────────────────────────────────────
function fetchURL(targetUrl, headers = {}) {
  return new Promise((resolve, reject) => {
    const lib = targetUrl.startsWith('https') ? https : http;
    const options = {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/json,*/*',
        ...headers
      }
    };
    lib.get(targetUrl, options, (res) => {
      if (res.statusCode === 301 || res.statusCode === 302) {
        return fetchURL(res.headers.location, headers).then(resolve).catch(reject);
      }
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve({ status: res.statusCode, body: data, headers: res.headers }));
      res.on('error', reject);
    }).on('error', reject);
  });
}

// ─── Surse stream ─────────────────────────────────────────────────────────────
// Fiecare sursa incearca sa returneze un stream URL pentru un IMDB ID

// VidSrc.to
async function getVidSrc(imdbId, season, episode) {
  try {
    let embedUrl;
    if (season && episode) {
      embedUrl = `https://vidsrc.to/embed/tv/${imdbId}/${season}/${episode}`;
    } else {
      embedUrl = `https://vidsrc.to/embed/movie/${imdbId}`;
    }
    return [{
      url: embedUrl,
      name: 'VidSrc',
      title: '🎬 VidSrc\nHD • Gratuit',
      externalUrl: embedUrl
    }];
  } catch(e) { return []; }
}

// VidSrc.me
async function getVidSrcMe(imdbId, season, episode) {
  try {
    let embedUrl;
    if (season && episode) {
      embedUrl = `https://vidsrc.me/embed/tv?imdb=${imdbId}&season=${season}&episode=${episode}`;
    } else {
      embedUrl = `https://vidsrc.me/embed/movie?imdb=${imdbId}`;
    }
    return [{
      url: embedUrl,
      name: 'VidSrc.me',
      title: '🎬 VidSrc.me\nHD • Gratuit',
      externalUrl: embedUrl
    }];
  } catch(e) { return []; }
}

// VidSrc.xyz  
async function getVidSrcXyz(imdbId, season, episode) {
  try {
    let embedUrl;
    if (season && episode) {
      embedUrl = `https://vidsrc.xyz/embed/tv/${imdbId}/${season}-${episode}`;
    } else {
      embedUrl = `https://vidsrc.xyz/embed/movie/${imdbId}`;
    }
    return [{
      url: embedUrl,
      name: 'VidSrc.xyz',
      title: '🎬 VidSrc.xyz\nHD • Gratuit',
      externalUrl: embedUrl
    }];
  } catch(e) { return []; }
}

// 2embed.cc
async function get2Embed(imdbId, season, episode) {
  try {
    let embedUrl;
    if (season && episode) {
      embedUrl = `https://www.2embed.cc/embedtv/${imdbId}&s=${season}&e=${episode}`;
    } else {
      embedUrl = `https://www.2embed.cc/embed/${imdbId}`;
    }
    return [{
      url: embedUrl,
      name: '2Embed',
      title: '🎬 2Embed\nHD • Gratuit',
      externalUrl: embedUrl
    }];
  } catch(e) { return []; }
}

// SuperEmbed
async function getSuperEmbed(imdbId, season, episode) {
  try {
    let embedUrl;
    if (season && episode) {
      embedUrl = `https://multiembed.mov/directstream.php?video_id=${imdbId}&tmdb=1&s=${season}&e=${episode}`;
    } else {
      embedUrl = `https://multiembed.mov/directstream.php?video_id=${imdbId}&tmdb=1`;
    }
    return [{
      url: embedUrl,
      name: 'MultiEmbed',
      title: '🎬 MultiEmbed\nHD • Gratuit',
      externalUrl: embedUrl
    }];
  } catch(e) { return []; }
}

// AutoEmbed
async function getAutoEmbed(imdbId, season, episode) {
  try {
    let embedUrl;
    if (season && episode) {
      embedUrl = `https://player.autoembed.cc/embed/tv/${imdbId}/${season}/${episode}`;
    } else {
      embedUrl = `https://player.autoembed.cc/embed/movie/${imdbId}`;
    }
    return [{
      url: embedUrl,
      name: 'AutoEmbed',
      title: '🎬 AutoEmbed\nHD • Gratuit',
      externalUrl: embedUrl
    }];
  } catch(e) { return []; }
}

// ─── Manifest ─────────────────────────────────────────────────────────────────
const manifest = {
  id: 'ro.streams.free',
  version: '1.0.0',
  name: '🎬 Free Streams',
  description: 'Filme și seriale gratuite HD — VidSrc, 2Embed, AutoEmbed și altele',
  logo: `${BASE_URL}/logo`,
  resources: ['stream'],
  types: ['movie', 'series'],
  catalogs: [],
  idPrefixes: ['tt']
};

const builder = new addonBuilder(manifest);

// ─── Stream Handler ───────────────────────────────────────────────────────────
builder.defineStreamHandler(async ({ type, id }) => {
  try {
    console.log(`[FreeStreams] Request: ${type} ${id}`);

    const parts = id.split(':');
    const imdbId = parts[0];
    const season = parts[1] ? parseInt(parts[1]) : null;
    const episode = parts[2] ? parseInt(parts[2]) : null;

    // Rulam toate sursele in paralel
    const [
      vidsrc,
      vidsrcMe,
      vidsrcXyz,
      embed2,
      superEmbed,
      autoEmbed
    ] = await Promise.allSettled([
      getVidSrc(imdbId, season, episode),
      getVidSrcMe(imdbId, season, episode),
      getVidSrcXyz(imdbId, season, episode),
      get2Embed(imdbId, season, episode),
      getSuperEmbed(imdbId, season, episode),
      getAutoEmbed(imdbId, season, episode)
    ]);

    const streams = [
      ...(vidsrc.value || []),
      ...(vidsrcMe.value || []),
      ...(vidsrcXyz.value || []),
      ...(embed2.value || []),
      ...(superEmbed.value || []),
      ...(autoEmbed.value || [])
    ];

    console.log(`[FreeStreams] Returning ${streams.length} streams for ${imdbId}`);
    return { streams };

  } catch (err) {
    console.error('[FreeStreams] Error:', err.message);
    return { streams: [] };
  }
});

// ─── Express server ───────────────────────────────────────────────────────────
const addonRouter = getRouter(builder.getInterface());
const app = express();

app.get('/logo', (req, res) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
    <rect width="200" height="200" rx="20" fill="#0f0f1a"/>
    <text x="100" y="75" font-family="Arial Black,Arial" font-size="28" font-weight="900" text-anchor="middle" fill="#e94560">FREE</text>
    <text x="100" y="120" font-family="Arial Black,Arial" font-size="28" font-weight="900" text-anchor="middle" fill="#ffffff">STREAMS</text>
    <text x="100" y="165" font-family="Arial Black,Arial" font-size="22" font-weight="900" text-anchor="middle" fill="#e94560">HD</text>
  </svg>`;
  res.setHeader('Content-Type', 'image/svg+xml');
  res.end(svg);
});

app.use(addonRouter);

app.listen(PORT, () => {
  console.log(`\n🎬 Free Streams Addon pornit!`);
  console.log(`➡️  Manifest: ${BASE_URL}/manifest.json\n`);
  console.log('📡 Surse: VidSrc, VidSrc.me, VidSrc.xyz, 2Embed, MultiEmbed, AutoEmbed');
});
