import Anthropic from '@anthropic-ai/sdk';
import { PROFILE } from './profile.js';

const client = new Anthropic(); // reads ANTHROPIC_API_KEY from env

const SYSTEM = `You screen emails for a job seeker. Decide if an email is a real job opportunity
(recruiter message, job alert listing, interview invite, application update) and how well it
matches the candidate's profile.

Candidate profile:
${PROFILE}

Respond with ONLY a JSON object, no markdown, in this shape:
{
  "is_job_related": boolean,
  "type": "opportunity" | "interview" | "application_update" | "job_alert_digest" | "other",
  "role": string,
  "company": string,
  "location": string,
  "match_score": number,   // 0-100, how well it fits the profile; 0 if not job related
  "reason": string,        // one short sentence
  "suggested_action": string // e.g. "Reply to recruiter", "Apply via link", "Ignore"
}`;

export async function classifyEmail(email) {
  const res = await client.messages.create({
    model: process.env.MODEL || 'claude-haiku-5-5',
    max_tokens: 500,
    system: SYSTEM,
    messages: [
      {
        role: 'user',
        content: `From: ${email.from}\nSubject: ${email.subject}\n\n${email.body}`,
      },
    ],
  });

  const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  try {
    return JSON.parse(text.replace(/```json|```/g, '').trim());
  } catch {
    return { is_job_related: false, match_score: 0, reason: 'Could not parse model output' };
  }
}
