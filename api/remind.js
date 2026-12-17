// Vercel Cron Serverless Function: checks 30-day Bench items & Active daily check-in
export default async function handler(req, res) {
  // Vercel Cron sends Authorization: Bearer $CRON_SECRET when CRON_SECRET is set.
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret && req.headers.authorization !== `Bearer ${cronSecret}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const resendKey = process.env.RESEND_API_KEY;
  const toEmail = process.env.REMINDER_EMAIL;
  const fromEmail = process.env.FROM_EMAIL || 'Project Airlock <onboarding@resend.dev>';
  const repo = process.env.GITHUB_REPO; // e.g. "PraveenRamR/project-airlock"
  const branch = process.env.GITHUB_BRANCH || 'main';
  const token = process.env.GITHUB_TOKEN;

  if (!repo) {
    return res.status(500).json({ error: 'Missing GITHUB_REPO env var.' });
  }

  try {
    // Load projects.json from GitHub
    const apiUrl = `https://api.github.com/repos/${repo}/contents/projects.json?ref=${branch}`;
    const headers = {
      Accept: 'application/vnd.github.raw+json',
      'User-Agent': 'project-airlock',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
    const fileRes = await fetch(apiUrl, { headers });
    if (!fileRes.ok) {
      return res.status(500).json({ error: 'Failed to fetch projects.json from GitHub' });
    }
    const data = await fileRes.json();

    const now = Date.now();
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
    const overdueBench = (data.bench || []).filter(
      (p) => now - new Date(p.addedAt).getTime() >= thirtyDaysMs
    );

    const today = new Date().toISOString().slice(0, 10);
    const active = data.active;
    const checkedInToday =
      active && (active.checkIns || []).some((c) => c.date === today);

    if (overdueBench.length === 0 && checkedInToday) {
      return res.status(200).json({ ok: true, message: 'Nothing to remind today.' });
    }

    const lines = [];
    if (active && !checkedInToday) {
      lines.push(`ACTIVE PROJECT CHECK-IN: ${active.name}`);
      lines.push(`Next Tiny Step: ${active.nextStep || 'Not set'}`);
      lines.push(`Status: You haven't logged a check-in yet today (${today}).`);
      lines.push('');
    }
    if (overdueBench.length > 0) {
      lines.push(`BENCH PROJECTS OVER 30 DAYS (${overdueBench.length}):`);
      overdueBench.forEach((p) => {
        const days = Math.floor((now - new Date(p.addedAt).getTime()) / (24 * 60 * 60 * 1000));
        lines.push(`- ${p.name} (${days} days on bench) — ${p.spark}`);
      });
    }

    const textBody = lines.join('\n');

    if (!resendKey || !toEmail) {
      return res.status(200).json({
        ok: true,
        dryRun: true,
        message: 'Set RESEND_API_KEY and REMINDER_EMAIL to send real emails.',
        preview: textBody
      });
    }

    const emailRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [toEmail],
        subject: `Project Airlock Reminder (${today})`,
        text: textBody
      })
    });

    if (!emailRes.ok) {
      const errText = await emailRes.text();
      return res.status(emailRes.status).json({ error: 'Resend failed', details: errText });
    }

    return res.status(200).json({ ok: true, sent: true, overdueCount: overdueBench.length });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
