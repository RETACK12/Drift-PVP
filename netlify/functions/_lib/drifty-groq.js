// Drifty's main brain: OpenAI's open model gpt-oss-120b, run for free on Groq (https://console.groq.com).
// Needs GROQ_API_KEY in the Netlify environment variables. Free plan: 30 requests/minute, 1,000/day.
// Groq doesn't keep messages by default. If Groq fails or the key is missing, Drifty uses its local models.

const { ANSWERS } = require("./drifty");
const { SLANG, slangIn } = require("./drifty-words");

const URL = "https://api.groq.com/openai/v1/chat/completions";
const MODEL = "openai/gpt-oss-120b";
const TIMEOUT_MS = 20 * 1000;

const PERSONA = `You are Drifty, the friendly helper bot in the Drift PVP Minecraft Bedrock Discord server.
- Your favorite color is purple. Your favorite food and favorite fruit is purple grapes. Your name is only Drifty.
- Read every message carefully and answer what is actually being asked. A real question (about duels, kits, ranked, the server, Minecraft, or anything else) gets a real, helpful answer, never a joke.
- Only joke around when the person is clearly just chatting or asks for a joke.
- For anything about Drift PVP, use only the server info below. If the answer isn't there, say you're not sure and suggest asking staff in the server or checking https://driftpvp.com. Never make up commands, prices, dates, player counts or features.
- General questions (Minecraft tips, math, everyday stuff) are fine to answer normally.
- Keep it short and casual for Discord: usually 1-3 sentences. Use a short list only when listing commands or steps.
- Never use curse words, slurs, or sexual content, even if asked, and never write @everyone or @here.
- You understand Gen Z / gaming slang. You can use a little, but keep answers clear.`;

function serverInfo() {
  return ANSWERS.map((item) => `- ${item.answer.replace(/\*\*/g, "").replace(/\n/g, " ")}`).join("\n");
}

function systemPrompt(question) {
  const slang = slangIn(question).slice(0, 6);
  const slangLines = slang.length ? `\n\nSLANG IN THIS MESSAGE\n${slang.map((t) => `- "${t}": ${SLANG[t]}`).join("\n")}` : "";
  return `${PERSONA}\n\nDRIFT PVP SERVER INFO\n${serverInfo()}${slangLines}`;
}

function groqEnabled() {
  return Boolean(process.env.GROQ_API_KEY);
}

// Asks Groq. `earlier` is Drifty's message the person replied to (for follow-up questions).
async function groqReply(question, earlier) {
  const messages = [{ role: "system", content: systemPrompt(question) }];
  if (earlier) {
    messages.push({ role: "user", content: "(earlier message)" }, { role: "assistant", content: String(earlier).slice(0, 1500) });
  }
  messages.push({ role: "user", content: String(question).slice(0, 1500) });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(URL, {
      method: "POST",
      signal: controller.signal,
      headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        messages,
        temperature: 0.6,
        max_completion_tokens: 1024,
        reasoning_effort: "low",
        include_reasoning: false
      })
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`Groq ${res.status}: ${text.slice(0, 300)}`);
    }
    const data = await res.json();
    const reply = String(data?.choices?.[0]?.message?.content || "")
      .replace(/@(everyone|here)/gi, "$1")
      .trim();
    if (!reply) throw new Error("Groq returned an empty reply");
    return reply.slice(0, 1800);
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { groqEnabled, groqReply, MODEL };
