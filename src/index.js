import 'dotenv/config';
import fs from 'fs';
import { getAuth, fetchRecentEmails } from './gmail.js';
import { classifyEmail } from './classify.js';
import { sendTelegram } from './telegram.js';

const STATE_PATH = 'state.json';
const MIN_SCORE = Number(process.env.MIN_SCORE || 60);
const POLL_MS = Number(process.env.POLL_MINUTES || 10) * 60 * 1000;

const loadState = () =>
  fs.existsSync(STATE_PATH) ? JSON.parse(fs.readFileSync(STATE_PATH, 'utf8')) : { seen: [] };
const saveState = (s) => fs.writeFileSync(STATE_PATH, JSON.stringify(s));

async function runOnce(auth) {
  const state = loadState();
  const seen = new Set(state.seen);
  const emails = await fetchRecentEmails(auth);
  const fresh = emails.filter((e) => !seen.has(e.id));
  console.log(`[${new Date().toLocaleTimeString()}] ${fresh.length} new email(s)`);

  for (const email of fresh) {
    try {
      const r = await classifyEmail(email);
      if (r.is_job_related && r.match_score >= MIN_SCORE) {
        await sendTelegram(
          `💼 ${r.role || 'Job opportunity'} @ ${r.company || 'Unknown'}\n` +
            `📍 ${r.location || 'N/A'}  |  Match: ${r.match_score}/100\n` +
            `📝 ${r.reason}\n` +
            `➡️ ${r.suggested_action}\n` +
            `✉️ From: ${email.from}\n${email.link}`
        );
      }
      seen.add(email.id);
    } catch (err) {
      console.error('Failed on email', email.id, err.message);
    }
  }

  // Keep the seen list from growing forever
  saveState({ seen: [...seen].slice(-500) });
}

const auth = await getAuth();
await runOnce(auth);
setInterval(() => runOnce(auth).catch(console.error), POLL_MS);
