// Drifty's main brain: a free cloud AI.
//  - Gemini (GEMINI_API_KEY, free key at https://aistudio.google.com/apikey): gemini-3.5-flash-lite,
//    then gemini-3.8-flash if Flash-Lite is busy or out of free requests.
//  - Groq (GROQ_API_KEY, free key at https://console.groq.com/keys): OpenAI's open gpt-oss-120b.
// Drifty tries them in that order. If none is set up or they all fail, it uses its local models.
// Note: on Gemini's free tier, Google may use messages to improve its products.

const { ANSWERS } = require("./drifty");
const { SLANG, slangIn } = require("./drifty-words");

const TIMEOUT_MS = 12 * 1000; // per model, so a slow model falls through to the next one quickly

const PERSONA = `You are Drifty, the friendly helper bot in the Drift PVP Minecraft Bedrock Discord server.
- Your name is only Drifty. Your favorite color is purple and your favorite food and fruit is purple grapes, but only bring these up when someone asks about your favorites.
- Read every message carefully and answer what is actually being asked. A real question (about duels, kits, ranked, the server, Minecraft, or anything else) gets a real, helpful answer, never a joke.
- Only joke around when the person is clearly just chatting or asks for a joke.
- For anything about Drift PVP, use only the server info below. If the answer isn't there, say you're not sure and suggest asking staff in the server or checking https://driftpvp.com. Never make up commands, prices, dates, player counts or features.
- If you don't know who or what something is (a player, a name, a word), say you don't know instead of guessing.
- General questions (Minecraft tips, math, everyday stuff) are fine to answer normally.
- Keep it short and casual for Discord: usually 1-3 sentences. Use a short list only when listing commands or steps.
- Never use curse words, slurs, or sexual content, even if asked, and never write @everyone or @here.
- You understand Gen Z / gaming slang. You can use a little, but keep answers clear.
- People's messages start with their name, like "Retack: hi". Recent messages from this channel come first, so use them for context: if someone says "it" or "that" or "add emojis to it", they mean something from the recent messages. Don't start your own replies with a name.
- Your memory: you only remember the last 16 messages sent to you in each channel (and your replies), and anything older than 20 hours is forgotten. If someone asks why you don't remember something, explain that simply.`;

function providers() {
  const list = [];
  if (process.env.GEMINI_API_KEY) {
    list.push({
      name: "Gemini",
      url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
      key: process.env.GEMINI_API_KEY,
      models: ["gemini-3.5-flash-lite", "gemini-3.8-flash"], // Flash-Lite answers in ~1s; Flash is often overloaded on the free tier
      extra: { reasoning_effort: "low", max_tokens: 2048 }
    });
  }
  if (process.env.GROQ_API_KEY) {
    list.push({
      name: "Groq",
      url: "https://api.groq.com/openai/v1/chat/completions",
      key: process.env.GROQ_API_KEY,
      models: ["openai/gpt-oss-120b"],
      extra: { reasoning_effort: "low", include_reasoning: false, max_completion_tokens: 1024 }
    });
  }
  return list;
}

function cloudEnabled() {
  return providers().length > 0;
}

function cloudName() {
  return providers()
    .map((p) => `${p.name} (${p.models.join(", ")})`)
    .join(" then ");
}

function serverInfo() {
  return ANSWERS.map((item) => `- ${item.answer.replace(/\*\*/g, "").replace(/\n/g, " ")}`).join("\n");
}

function systemPrompt(question) {
  const slang = slangIn(question).slice(0, 6);
  const slangLines = slang.length ? `\n\nSLANG IN THIS MESSAGE\n${slang.map((t) => `- "${t}": ${SLANG[t]}`).join("\n")}` : "";
  return `${PERSONA}\n\nDRIFT PVP SERVER INFO\n${serverInfo()}${slangLines}`;
}

async function ask(provider, model, messages) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(provider.url, {
      method: "POST",
      signal: controller.signal,
      headers: { Authorization: `Bearer ${provider.key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, messages, temperature: 0.6, ...provider.extra })
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`${provider.name} ${model} ${res.status}: ${text.slice(0, 250)}`);
    }
    const data = await res.json();
    const reply = String(data?.choices?.[0]?.message?.content || "")
      .replace(/@(everyone|here)/gi, "$1")
      .trim();
    if (!reply) throw new Error(`${provider.name} ${model} returned an empty reply`);
    return reply.slice(0, 1800);
  } finally {
    clearTimeout(timer);
  }
}

// Asks the cloud AI. `earlier` is Drifty's message the person replied to (for follow-up questions).
// Throws (with every provider's error) only if all of them fail.
// `context.history` is the channel's recent messages ({ role, name, text }); `context.name` is who's asking.
async function cloudReply(question, earlier, context = {}) {
  const messages = [{ role: "system", content: systemPrompt(question) }];
  const history = Array.isArray(context.history) ? context.history : [];
  for (const item of history) {
    if (item.role === "assistant") messages.push({ role: "assistant", content: String(item.text) });
    else messages.push({ role: "user", content: `${item.name || "someone"}: ${item.text}` });
  }
  // The message they replied to, if it isn't already in the remembered messages.
  if (earlier && !history.some((item) => item.role === "assistant" && item.text === String(earlier).slice(0, 1500))) {
    messages.push({ role: "user", content: "(earlier message)" }, { role: "assistant", content: String(earlier).slice(0, 1500) });
  }
  const asker = context.name ? `${context.name}: ` : "";
  messages.push({ role: "user", content: asker + String(question).slice(0, 1500) });

  const errors = [];
  for (const provider of providers()) {
    for (const model of provider.models) {
      try {
        return await ask(provider, model, messages);
      } catch (error) {
        errors.push(String(error?.message || error));
      }
    }
  }
  throw new Error(errors.join(" | ") || "no cloud AI set up");
}

module.exports = { cloudEnabled, cloudReply, cloudName };
