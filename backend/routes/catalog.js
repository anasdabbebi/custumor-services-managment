const express = require('express');
const path = require('path');
const fs = require('fs');
const https = require('https');
const http = require('http');

const router = express.Router();

const FALLBACK_FILE = path.join(__dirname, '..', 'data', 'parts-catalog.json');
const catalogFile = process.env.PARTS_CATALOG_FILE
  ? path.resolve(process.env.PARTS_CATALOG_FILE)
  : FALLBACK_FILE;
const remoteCatalogUrl = process.env.PARTS_CATALOG_URL;

let catalogCache = [];
let catalogSource = 'embedded';
let lastLoadedAt = 0;

async function readCatalogFile() {
  try {
    const payload = await fs.promises.readFile(catalogFile, 'utf8');
    const parsed = JSON.parse(payload);
    return Array.isArray(parsed) ? parsed : parsed.items || [];
  } catch (error) {
    if (catalogFile !== FALLBACK_FILE && fs.existsSync(FALLBACK_FILE)) {
      const fallbackPayload = await fs.promises.readFile(FALLBACK_FILE, 'utf8');
      const parsed = JSON.parse(fallbackPayload);
      return Array.isArray(parsed) ? parsed : parsed.items || [];
    }
    console.warn('No catalog file available', error.message);
    return [];
  }
}

function requestJson(url) {
  return new Promise((resolve, reject) => {
    const handler = url.startsWith('https') ? https : http;
    const req = handler.get(url, res => {
      if (res.statusCode && res.statusCode >= 400) {
        reject(new Error(`Remote catalog responded with status ${res.statusCode}`));
        res.resume();
        return;
      }
      let raw = '';
      res.setEncoding('utf8');
      res.on('data', chunk => { raw += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(raw);
          resolve(parsed);
        } catch (error) {
          reject(error);
        }
      });
    });
    req.on('error', reject);
  });
}

async function fetchRemoteCatalog() {
  if (!remoteCatalogUrl) {
    return null;
  }
  const payload = await requestJson(remoteCatalogUrl);
  return Array.isArray(payload) ? payload : payload.items || [];
}

async function loadCatalog(forceReload = false) {
  const isCacheFresh = Date.now() - lastLoadedAt < 2 * 60 * 1000; // 2 minutes
  if (!forceReload && catalogCache.length && isCacheFresh) {
    return { items: catalogCache, source: catalogSource };
  }

  if (remoteCatalogUrl) {
    try {
      const remoteItems = await fetchRemoteCatalog();
      catalogCache = remoteItems;
      catalogSource = 'remote';
      lastLoadedAt = Date.now();
      return { items: catalogCache, source: catalogSource };
    } catch (error) {
      console.warn('Remote catalog fetch failed, falling back to bundled file.', error.message);
    }
  }

  const fileItems = await readCatalogFile();
  catalogCache = fileItems;
  catalogSource = 'embedded';
  lastLoadedAt = Date.now();
  return { items: catalogCache, source: catalogSource };
}

function matchesSearch(part = {}, searchTerm) {
  if (!searchTerm) {
    return true;
  }
  const haystack = [part.name, part.partNumber, part.category, part.supplier]
    .filter(Boolean)
    .map(value => value.toString().toLowerCase())
    .join(' ');
  return haystack.includes(searchTerm);
}

router.get('/parts', async (req, res) => {
  try {
    const search = (req.query.search || '').toString().trim().toLowerCase();
    const limit = Math.min(Number(req.query.limit) || 20, 100);
    const { items, source } = await loadCatalog(false);
    const filtered = items.filter(item => matchesSearch(item, search));
    const ranked = search
      ? filtered.sort((a, b) => {
          const aName = (a.name || '').toLowerCase();
          const bName = (b.name || '').toLowerCase();
          const scoreA = aName.indexOf(search);
          const scoreB = bName.indexOf(search);
          return scoreA - scoreB;
        })
      : filtered;

    res.json({
      items: ranked.slice(0, limit),
      total: ranked.length,
      source,
      refreshedAt: lastLoadedAt
    });
  } catch (error) {
    console.error('Unable to serve catalog data', error);
    res.status(500).json({ message: 'Unable to load parts catalog', details: error.message });
  }
});

module.exports = router;
