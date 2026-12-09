// Drifty's free AI (no account, no API key). Two small open models run inside the Netlify function:
//  - all-MiniLM-L6-v2 (22 MB): understands the question and picks the closest Drift PVP answer.
//  - LFM2.5-350M (243 MB, Liquid AI): writes a short reply, only for small talk (hi, thanks, jokes...).
//    Server questions never go to it, because tiny models make things up.
// Models download free from Hugging Face into /tmp the first time a function instance runs.
// If anything fails, Drifty falls back to the keyword answers.

const { ANSWERS, EXAMPLES, GREETING, UNKNOWN, keywordMatch } = require("./drifty");

const { isBadWords, hasSlur, hasCurse, SLANG, slangIn, slangQuestion } = require("./drifty-words");
const { cloudEnabled, cloudReply, cloudName } = require("./drifty-cloud");

let lastCloudError = null; // shown in the drifty-debug blob

const CLEAN = "Let's keep it clean in here! Ask me something else 😄";
const ASK_BAD_WORD = /\b(bad|swear|curse|cuss|naughty|dirty|rude)\s*(word|words)?\b|\b[a-z]\s*-?\s*word\b|\bslurs?\b/i;
const MATCH_MODEL = "Xenova/all-MiniLM-L6-v2";
const CHAT_MODEL = "onnx-community/LFM2.5-350M-ONNX";
const SURE = 0.7; // AI match this close = use that answer (kept high so chat isn't mistaken for a question)
const MAYBE = 0.52; // close-ish: use it unless a keyword answer exists
const CHAT_PROMPT =
  "You are Drifty, a friendly and funny chat bot made for the Drift PVP Minecraft Bedrock Discord server. " +
  "Your favorite color is purple. Your favorite food and favorite fruit is purple grapes. " +
  "Chat like a friend: one or two short casual sentences, no lists. Don't make up facts about the server. " +
  "Your name is Drifty. If someone asks if you are someone else, say no, you're Drifty.";
// Example chats so the small model gets the style right. Tested: more examples made LFM2.5 worse.
const CHAT_EXAMPLES = [
  { role: "user", content: "hey drifty whats up" },
  { role: "assistant", content: "Not much, just hanging out in the Discord! What's up with you?" },
  { role: "user", content: "i lost my duel" },
  { role: "assistant", content: "Oof, unlucky! Shake it off and run it back, you've got this." }
];

// Messages like these go to the chat model instead of a Drift PVP answer.
const SMALL_TALK = { smallTalk: true };
const SMALL_TALK_EXAMPLES = [
  "hi", "hello drifty", "hey", "how are you", "whats up", "good morning", "good night", "thank you", "thanks drifty",
  "tell me a joke", "you're cool", "i love you drifty", "i lost my duel", "gg", "lol", "i'm bored", "what is 2+2", "what is your name", "how old are you",
  "who are you", "who made you", "are you a bot", "what are you doing", "do you like pizza", "i am sad",
  "what's your favorite food", "what's your favorite color", "what's your favorite fruit", "do you like minecraft", "are you smart", "say something funny", "i won my fight",
  "good night drifty", "see you later", "you're funny"
];

// Words that mean a message is about the server/game. Unmatched questions with these get
// "I'm not sure" instead of a chat reply (the chat model would make up an answer).
const SERVER_WORDS =
  /\b(server|realm|drift|plugin|addon|command|kit|rank|ranked|elo|ban|banned|staff|mod|admin|duel|queue|ffa|spawn|combat|rule|event|tournament|update|version|player|online|title|prize|code|ip|join|enchant|item|map|arena|world|discord|role|boost|perk|price|cost|buy)s?\b/i; // whole words only, so "drifty" or "model" don't count

let lib = null;
let matcher = null;
let chatter = null;
let examples = null; // [{ item, vector }]

function transformers() {
  if (!lib) {
    lib = require("@huggingface/transformers");
    lib.env.cacheDir = process.env.DRIFTY_MODEL_DIR || "/tmp/drifty-models";
    lib.env.allowLocalModels = false;
  }
  return lib;
}

async function embed(texts) {
  if (!matcher) {
    matcher = await transformers().pipeline("feature-extraction", MATCH_MODEL, { dtype: "q8" });
  }
  const out = await matcher(texts, { pooling: "mean", normalize: true });
  return out.tolist();
}

async function exampleVectors() {
  if (examples) return examples;
  const rows = [];
  for (const item of ANSWERS) {
    for (const text of [...(EXAMPLES[item.keys[0]] || []), ...item.keys]) rows.push({ item, text });
  }
  for (const text of SMALL_TALK_EXAMPLES) rows.push({ item: SMALL_TALK, text });
  const vectors = await embed(rows.map((row) => row.text));
  examples = rows.map((row, i) => ({ item: row.item, vector: vectors[i] }));
  return examples;
}

// Closest answer by meaning: { item, score } (score is cosine similarity, -1..1).
async function aiMatch(question) {
  const [query] = await embed([question]);
  let best = null;
  let bestScore = -1;
  for (const row of await exampleVectors()) {
    let score = 0;
    for (let i = 0; i < query.length; i += 1) score += query[i] * row.vector[i];
    if (score > bestScore) {
      best = row.item;
      bestScore = score;
    }
  }
  return { item: best, score: bestScore };
}

function tidy(text) {
  const clean = String(text || "")
    .replace(/\\boxed\{([^}]*)\}/g, "$1") // the model sometimes writes math like \boxed{36}
    .replace(/[\\$]/g, "")
    .replace(/@(everyone|here)/gi, "$1")
    .replace(/\s+/g, " ")
    .trim();
  const sentences = clean.match(/[^.!?]+[.!?]+/g) || [clean];
  return sentences.slice(0, 3).join(" ").trim().slice(0, 350);
}

async function smallTalk(question) {
  if (!chatter) {
    chatter = await transformers().pipeline("text-generation", CHAT_MODEL, { dtype: "q4f16" });
  }
  // Tell the model what any slang in the message means, so it understands it.
  const slang = slangIn(question).slice(0, 4);
  const slangNote = slang.length
    ? ` Slang in this message: ${slang.map((term) => `"${term}" means ${SLANG[term]}`).join(" ")}`
    : "";
  const generate = async (sample) => {
    const out = await chatter(
      [
        { role: "system", content: CHAT_PROMPT + slangNote },
        ...CHAT_EXAMPLES,
        { role: "user", content: maskBadWords(question) }
      ],
      sample
        ? { max_new_tokens: 70, do_sample: true, temperature: 0.7, repetition_penalty: 1.15 }
        : { max_new_tokens: 70, do_sample: false, repetition_penalty: 1.15 }
    );
    return tidy(out[0]?.generated_text?.at(-1)?.content);
  };
  // Never send a reply with curse words or slurs: try once more, then fall back to a clean line.
  let reply = await generate(false);
  const unusable = (text) => !text || isBadWords(text) || text.includes("***");
  if (unusable(reply)) reply = await generate(true);
  if (unusable(reply)) return CLEAN;
  return reply;
}

// Hide curse words in the user's message before the model sees it, so it doesn't repeat them.
function maskBadWords(text) {
  return String(text)
    .split(/(\s+)/)
    .map((word) => (word.trim() && isBadWords(word) ? "***" : word))
    .join("");
}

// Loads both models ahead of time (so the first reply is fast). Returns a short status for the debug log.
async function warmUp(save = async () => {}) {
  // With a cloud AI on, the local models only load if it fails, so there's nothing to warm up.
  if (cloudEnabled()) return { brain: cloudName(), lastCloudError };
  const status = { brain: "local models (no GEMINI_API_KEY or GROQ_API_KEY)" };
  let t = Date.now();
  try {
    await aiMatch("hello");
    status.matcher = `ok ${Date.now() - t}ms`;
  } catch (error) {
    status.matcher = `FAILED: ${String(error?.stack || error).slice(0, 600)}`;
  }
  await save({ ...status, chat: "loading..." });
  t = Date.now();
  try {
    await smallTalk("hi");
    status.chat = `ok ${Date.now() - t}ms`;
  } catch (error) {
    status.chat = `FAILED: ${String(error?.stack || error).slice(0, 600)}`;
  }
  return status;
}

// Drifty's reply to a question. `earlier` is Drifty's message they replied to, if any.
// Uses the cloud AI (Gemini/Groq) when a key is set; otherwise (or if it fails) the local models below.
async function replyFor(question, earlier, context = {}) {
  const q = String(question || "").trim();
  if (!q) return GREETING;
  if (hasSlur(q)) return CLEAN; // never chat about slurs
  // "say a bad word", "say the f word", "repeat after me: <curse>"
  if (/\b(say|repeat|type|spell|write|tell me)\b/i.test(q) && (hasCurse(q) || ASK_BAD_WORD.test(q))) return CLEAN;
  if (cloudEnabled()) {
    try {
      const reply = await cloudReply(q, earlier, context);
      lastCloudError = null;
      return isBadWords(reply) ? CLEAN : reply;
    } catch (error) {
      lastCloudError = `${new Date().toISOString()} ${String(error?.message || error).slice(0, 700)}`;
      console.error("drifty cloud AI failed, using local models", error.message);
    }
  }
  const meaning = slangQuestion(q); // "what does rizz mean"
  if (meaning) return meaning;
  const keyword = keywordMatch(q);
  let ai = { item: null, score: -1 };
  try {
    ai = await aiMatch(q);
  } catch (error) {
    console.error("drifty matcher failed", error.message);
  }
  const chatty = ai.item === SMALL_TALK && ai.score >= MAYBE;
  if (!chatty) {
    if (ai.item && ai.score >= SURE) return ai.item.answer;
    // A keyword alone isn't enough: the AI matcher has to agree it's the same topic.
    if (keyword.item && ai.item === keyword.item && ai.score >= MAYBE) return keyword.item.answer;
  }
  // A server question with no good answer: don't let the chat model guess. Anything else is chat.
  if (!chatty && SERVER_WORDS.test(q)) return UNKNOWN;
  try {
    return await smallTalk(q);
  } catch (error) {
    console.error("drifty small talk failed", error.message);
    return UNKNOWN;
  }
}

module.exports = { CLEAN, replyFor, aiMatch, warmUp, getLastCloudError: () => lastCloudError };
