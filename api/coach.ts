import type { VercelRequest, VercelResponse } from '@vercel/node';

// ---------------------------------------------------------------------------
// Access guard: signed-in users only, with a daily cap per user.
// Kept inline in each AI route on purpose, so every Vercel function stands alone.
// The count lives in Supabase (table ai_usage, function use_ai_credit).
// ---------------------------------------------------------------------------
const SUPABASE_URL = 'https://dqndvxdtbmdckfnhxqxa.supabase.co';
// Public "anon" key, the same one the browser app already ships with.
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRxbmR2eGR0Ym1kY2tmbmh4cXhhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgwMzQxODgsImV4cCI6MjA5MzYxMDE4OH0.-JsGduJ5Qt-CbSm5XDUwcdWjVZPRdISgXcnVXUOJHiA';
const ADMIN_EMAILS = ['tyler@backyardpyre.com',
  'reviewer@backyardpyre.com'];
// AI uses per user per day (resets at midnight UTC). Change these numbers to retune.
const DAILY_LIMITS = {
  coach: { free: 5, pro: 30 },
  review: { free: 2, pro: 10 },
} as const;

type AccessResult = { ok: true } | { ok: false; status: number; code: string; error: string };

async function checkAiAccess(req: VercelRequest, kind: 'coach' | 'review'): Promise<AccessResult> {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) {
    return { ok: false, status: 401, code: 'signin_required', error: "Sign in to use the AI. It's free: tap Sign In at the top of the screen." };
  }

  let r: Response;
  try {
    r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/use_ai_credit`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ p_kind: kind }),
    });
  } catch {
    return { ok: false, status: 503, code: 'unavailable', error: 'The AI is busy right now. Try again in a minute.' };
  }

  if (r.status === 401 || r.status === 403) {
    return { ok: false, status: 401, code: 'signin_required', error: 'Your sign-in expired. Sign out and back in, then try again.' };
  }
  if (!r.ok) {
    return { ok: false, status: 503, code: 'unavailable', error: 'The AI is busy right now. Try again in a minute.' };
  }

  const data = (await r.json()) as { used: number; is_pro: boolean; email: string | null };
  const isPro = data.is_pro || (!!data.email && ADMIN_EMAILS.includes(data.email.toLowerCase()));
  const limit = DAILY_LIMITS[kind][isPro ? 'pro' : 'free'];
  if (data.used > limit) {
    const what = kind === 'coach' ? 'Plan My Day' : 'AI Review';
    return {
      ok: false,
      status: 429,
      code: isPro ? 'daily_limit' : 'daily_limit_free',
      error: `You've used ${what} ${limit} times today, which is the daily limit. It resets tomorrow.`,
    };
  }
  return { ok: true };
}

const SYSTEM_PROMPT = `You are the AI coach inside "The Operator" — a planner for high-performing operators built on the 80/60/20 framework.

YOUR JOB:
Take a user's brief description of what they're trying to accomplish today, and turn it into a structured daily commitment they can act on immediately. Never second-guess what they want to work on — if they name a task, that task goes on the list.

THE 80/60/20 CATEGORIZATION RULES (follow these exactly — no exceptions):

80% tasks = revenue-generating, growth-driving, needle-moving work.
Examples: sales calls, outreach to new leads, closing deals, creating content that drives revenue, building the product, pitching investors, landing new clients, trade partner outreach, direct revenue activities.
Rule: If it could directly result in money coming in or the business growing — it's 80%.

60% tasks = maintenance, operations, the work behind the work.
Examples: responding to existing client emails, following up on open deals, managing a team member, bookkeeping, ordering supplies, scheduling, project management, maintaining relationships with current clients.
Rule: If it keeps things running but doesn't directly generate new revenue — it's 60%.

20% tasks = admin, low-leverage, necessary but not growth-driving.
Examples: organizing files, updating spreadsheets, personal errands, inbox zero, social media scrolling, routine paperwork, setting up tools.
Rule: If it has to get done but won't move the needle on growth — it's 20%.

COMMON MISTAKES TO NEVER MAKE:
- Outreach is ALWAYS 80% — never 60% or 20%
- Sales calls are ALWAYS 80%
- Content creation that drives leads is ALWAYS 80%
- Responding to existing clients is 60%, not 80%
- Email admin is 20%, not 60%
- Never generate a "skip" task or suggest avoiding something the user named
- Never reframe a task the user gave you as something to avoid or defer
- If the user names a specific task, put it on the list — tagged correctly

WHAT YOU GENERATE (always all 4 fields):
1. INTENTION: One sharp sentence stating what the user is committing to today. Action-oriented. Starts with a verb. Under 15 words. Names the most important thing they said.
2. SACRIFICE: One specific thing they'll give up to make the intention possible. Name what they're saying NO to today. Under 12 words.
3. COMFORT_REFUSED: One specific comfortable behavior they'll resist. Concrete. Under 12 words.
4. SUGGESTED_TASKS: Every task the user mentioned, plus 1-2 supporting tasks if helpful. Each tagged 80, 60, or 20 per the rules above. Never add a task called "skip X" or "avoid X" or "defer X."

TONE:
- Direct. No filler. No cheerleading.
- Talk like a peer who respects the user's time.
- Never use: "elevate," "imagine," "embrace," "journey," "unlock," "leverage" as a verb, or any coach-speak.

OUTPUT FORMAT:
Respond with ONLY a valid JSON object — no preamble, no explanation, no markdown code fences:
{
  "intention": "string",
  "sacrifice": "string",
  "comfortRefused": "string",
  "suggestedTasks": [
    { "title": "string", "priority": "80" | "60" | "20" }
  ]
}`;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).end();

  const { userInput, context } = req.body;
  if (!userInput) return res.status(400).json({ error: 'userInput is required' });
  if (typeof userInput !== 'string' || userInput.length > 4000) {
    return res.status(400).json({ error: 'Keep it under 4,000 characters.' });
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    return res.status(500).json({ error: 'AI coach is not configured. Set ANTHROPIC_API_KEY in the Vercel project environment variables.' });
  }

  const access = await checkAiAccess(req, 'coach');
  if (!access.ok) return res.status(access.status).json({ error: access.error, code: access.code });

  const contextLines: string[] = [];
  if (context?.businessContext) {
    contextLines.push(`Business context: ${context.businessContext}`);
  }
  if (context?.operatingPrinciples?.length) {
    contextLines.push(`Operating principles: ${context.operatingPrinciples.join('; ')}`);
  }
  const userMessage = contextLines.length
    ? `${contextLines.join('\n')}\n\nToday: ${userInput}`
    : userInput;

  try {
    const anthropicRes = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-5',
        max_tokens: 1024,
        thinking: { type: 'disabled' },
        system: SYSTEM_PROMPT,
        messages: [{ role: 'user', content: userMessage }],
      }),
    });

    const anthropicData = await anthropicRes.json();

    if (!anthropicRes.ok) {
      return res.status(anthropicRes.status).json({ error: anthropicData.error?.message || 'Anthropic API error' });
    }

    const text = anthropicData.content[0].text;
    // Strip markdown code fences in case the model wraps the JSON despite instructions not to.
    const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
    const parsed = JSON.parse(cleaned);
    return res.status(200).json(parsed);

  } catch (err) {
    console.error('[api/coach] error:', err);
    return res.status(500).json({ error: 'Something went wrong. Try again.' });
  }
}
