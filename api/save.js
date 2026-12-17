// Vercel Serverless Function: commits updated projects.json to GitHub
import { timingSafeEqual } from 'node:crypto';

function passwordMatches(provided, expected) {
  if (!provided || !expected) return false;
  const a = Buffer.from(String(provided));
  const b = Buffer.from(String(expected));
  return a.length === b.length && timingSafeEqual(a, b);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const expectedPassword = process.env.AIRLOCK_PASSWORD;
  if (!expectedPassword) {
    return res.status(500).json({ error: 'Missing AIRLOCK_PASSWORD environment variable on Vercel.' });
  }
  if (!passwordMatches(req.headers['x-airlock-password'], expectedPassword)) {
    return res.status(401).json({ error: 'Unauthorized: wrong or missing Airlock password.' });
  }

  const token = process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_REPO; // e.g. "PraveenRamR/project-airlock"
  const branch = process.env.GITHUB_BRANCH || 'main';
  const filePath = 'projects.json';

  if (!token || !repo) {
    return res.status(500).json({
      error: 'Missing GITHUB_TOKEN or GITHUB_REPO environment variables on Vercel.'
    });
  }

  try {
    const newData = req.body;
    newData.updatedAt = new Date().toISOString();

    const apiUrl = `https://api.github.com/repos/${repo}/contents/${filePath}`;
    const headers = {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'project-airlock'
    };

    // 1. Get current file SHA
    let sha = undefined;
    const getRes = await fetch(`${apiUrl}?ref=${branch}`, { headers });
    if (getRes.ok) {
      const existing = await getRes.json();
      sha = existing.sha;
    }

    // 2. Commit updated projects.json
    const content = Buffer.from(JSON.stringify(newData, null, 2), 'utf-8').toString('base64');
    const putRes = await fetch(apiUrl, {
      method: 'PUT',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: `chore(airlock): update projects.json (${new Date().toISOString().slice(0, 10)})`,
        content,
        branch,
        ...(sha ? { sha } : {})
      })
    });

    if (!putRes.ok) {
      const errText = await putRes.text();
      return res.status(putRes.status).json({ error: 'GitHub commit failed', details: errText });
    }

    return res.status(200).json({ ok: true, updatedAt: newData.updatedAt });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
