import { google } from 'googleapis';
import fs from 'fs';
import http from 'http';

const SCOPES = ['https://www.googleapis.com/auth/gmail.readonly'];
const TOKEN_PATH = 'token.json';
const PORT = 3000;

export async function getAuth() {
  const creds = JSON.parse(fs.readFileSync('credentials.json', 'utf8'));
  const { client_id, client_secret } = creds.installed || creds.web;
  const client = new google.auth.OAuth2(
    client_id,
    client_secret,
    `http://localhost:${PORT}`
  );

  if (fs.existsSync(TOKEN_PATH)) {
    client.setCredentials(JSON.parse(fs.readFileSync(TOKEN_PATH, 'utf8')));
    return client;
  }

  const url = client.generateAuthUrl({ access_type: 'offline', scope: SCOPES });
  console.log('\nOpen this URL in your browser and approve access:\n\n' + url + '\n');

  const code = await new Promise((resolve) => {
    const server = http
      .createServer((req, res) => {
        const c = new URL(req.url, `http://localhost:${PORT}`).searchParams.get('code');
        if (c) {
          res.end('Authorized! You can close this tab.');
          server.close();
          resolve(c);
        } else {
          res.end('Waiting for authorization...');
        }
      })
      .listen(PORT);
  });

  const { tokens } = await client.getToken(code);
  client.setCredentials(tokens);
  fs.writeFileSync(TOKEN_PATH, JSON.stringify(tokens));
  return client;
}

function decode(data) {
  return Buffer.from(data, 'base64url').toString('utf8');
}

function extractText(payload) {
  if (!payload) return '';
  if (payload.mimeType === 'text/plain' && payload.body?.data) {
    return decode(payload.body.data);
  }
  if (payload.parts) {
    // Prefer plain text; fall back to stripped HTML
    for (const p of payload.parts) {
      const t = extractText(p);
      if (t) return t;
    }
  }
  if (payload.mimeType === 'text/html' && payload.body?.data) {
    return decode(payload.body.data).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  }
  return '';
}

export async function fetchRecentEmails(auth, maxResults = 25) {
  const gmail = google.gmail({ version: 'v1', auth });
  const list = await gmail.users.messages.list({
    userId: 'me',
    q: 'in:inbox newer_than:2d',
    maxResults,
  });

  const emails = [];
  for (const m of list.data.messages || []) {
    const msg = await gmail.users.messages.get({ userId: 'me', id: m.id, format: 'full' });
    const header = (name) =>
      msg.data.payload.headers.find((h) => h.name.toLowerCase() === name)?.value || '';
    emails.push({
      id: m.id,
      from: header('from'),
      subject: header('subject'),
      body: extractText(msg.data.payload).slice(0, 4000), // keep token cost low
      link: `https://mail.google.com/mail/u/0/#inbox/${m.id}`,
    });
  }
  return emails;
}
