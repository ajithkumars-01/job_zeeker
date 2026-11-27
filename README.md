# Job Alert Bot (Gmail -> Claude -> Telegram)

Checks your inbox every few minutes, asks an LLM whether each new email is a job
opportunity that fits your profile, and pings you on Telegram if it scores high enough.
Read-only: it never sends, deletes, or modifies email.

## Setup

1. **Node 18+**, then `npm install`
2. **Gmail API credentials**
   - Go to console.cloud.google.com, create a project, enable the *Gmail API*.
   - OAuth consent screen: External, add your own Gmail as a *test user*.
   - Credentials -> Create OAuth client ID -> **Desktop app** -> download JSON.
   - Save it in this folder as `credentials.json`.
3. **Telegram bot**
   - Message @BotFather on Telegram, send `/newbot`, copy the token.
   - Send any message to your new bot, then open
     `https://api.telegram.org/bot<TOKEN>/getUpdates` and copy `chat.id`.
4. **Anthropic API key** from console.anthropic.com
5. `cp .env.example .env` and fill in the values
6. Edit `src/profile.js` to describe the roles you want
7. `npm start` - the first run prints a Google URL; approve it once and a
   `token.json` is saved for later runs.

## Files
- `src/gmail.js`    - OAuth + fetching/parsing emails
- `src/classify.js` - LLM prompt that returns structured JSON
- `src/telegram.js` - sends the alert
- `src/index.js`    - polling loop + de-duplication
- `src/profile.js`  - what you're looking for

## Keep running
Run it on your PC, or deploy to Railway/Render, or use `pm2 start src/index.js`.

## Next steps
- Add job feeds (RSS/APIs) as extra sources feeding the same classifier
- Add a `draftReply()` step that writes a reply for you to approve
- Keep a human approval step before anything is ever sent or submitted
