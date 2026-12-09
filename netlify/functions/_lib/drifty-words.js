// Drifty's word lists: a filter so it never says curse words or slurs, and a slang dictionary.

// ---- Filter ----

// Curse words: matched as whole words (with endings like -ing/-ed/-s), so "class" or "hello" are fine.
const CURSES = [
  "fuck", "fucking", "fucker", "fucked", "fck", "fuk", "f u c k", "motherfucker", "mf", "mfer",
  "shit", "shitty", "bullshit", "sh1t", "bitch", "bitches", "bastard", "ass", "asshole", "arse", "dick", "dickhead",
  "cock", "pussy", "cunt", "piss", "pissed", "damn", "dammit", "goddamn", "hell", "crap", "whore", "slut",
  "wtf", "stfu", "ffs", "lmfao", "af"
];
// Slurs: also checked with spaces and symbols removed, so "n i g" style tricks are caught.
const SLURS = [
  "nigger", "nigga", "nigg", "negro", "faggot", "fag", "retard", "retarded", "tranny", "chink", "spic", "kike",
  "wetback", "gook", "coon", "dyke", "beaner", "towelhead", "raghead", "paki", "cracker", "honky", "gypsy", "jap"
];

// ("hoe" is left out on purpose: it's a Minecraft tool.)
const LEET = { 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t", 8: "b", "@": "a", $: "s", "|": "i" };

function normalize(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[0134578@$|]/g, (ch) => LEET[ch] ?? ch)
    .replace(/(.)\1{2,}/g, "$1$1"); // "fuuuuck" -> "fuuck"
}

const curseRe = new RegExp(`\\b(${CURSES.map((w) => w.replace(/ /g, "\\s*")).join("|")})(s|es|ed|ing|er|y)?\\b`, "i");
const slurWordRe = new RegExp(`\\b(${SLURS.join("|")})(s|es|ed|ing|er|y)?\\b`, "i");
const slurSquashedRe = new RegExp(`(nigg|faggot|tranny|retard|kike|chink|wetback)`, "i");

function stretchLetters(text) {
  // "fuuck" -> "fuck" style: collapse doubles so stretched words still match the lists.
  return text.replace(/(.)\1+/g, "$1");
}

// Masked spellings: "f*ck", "sh*t", "b!tch" -> try the letters the symbol could stand for.
function unmasked(text) {
  const n = normalize(text).replace(/(?<=[a-z])!(?=[a-z])/g, "i");
  if (!n.includes("*")) return [n];
  return ["u", "i", "a", "o", "e"].map((letter) => n.split("*").join(letter));
}

function hasSlur(text) {
  return unmasked(text).some(slurCheck);
}

function slurCheck(n) {
  const squashed = n.replace(/[^a-z]/g, "");
  return slurWordRe.test(n) || slurWordRe.test(stretchLetters(n)) || slurSquashedRe.test(squashed) || slurSquashedRe.test(stretchLetters(squashed));
}

function hasCurse(text) {
  return unmasked(text).some((n) => curseRe.test(n) || curseRe.test(stretchLetters(n)));
}

// True if Drifty must not say this text.
function isBadWords(text) {
  return hasSlur(text) || hasCurse(text);
}

// ---- Slang ----
// Newer slang and what it means. Drifty uses these to explain slang ("what does rizz mean")
// and to understand messages that use it. Keep definitions clean and short.
const SLANG = {
  rizz: "charm or flirting skills. \"He's got rizz\" means he's smooth.",
  "no cap": "no lie, for real.",
  cap: "a lie. \"That's cap\" means that's not true.",
  bussin: "really good, usually about food.",
  sus: "suspicious or shady.",
  mid: "average, nothing special (kind of an insult).",
  bet: "okay, deal, sounds good.",
  fr: "for real.",
  ong: "on god, meaning \"I swear\".",
  delulu: "delusional, believing something unrealistic.",
  skibidi: "a nonsense word from the Skibidi Toilet videos, used as a joke or to mean something is weird.",
  sigma: "someone who's cool and does their own thing.",
  aura: "the vibe or respect someone has. Doing something cool gains aura, doing something cringe loses aura.",
  "aura farming": "doing stuff just to look cool and gain aura.",
  glaze: "to overpraise someone or hype them up way too much.",
  glazing: "overpraising someone or hyping them up way too much.",
  cooked: "done for, in big trouble. \"I'm cooked\" means it's over for me.",
  "fanum tax": "taking a bite of someone else's food (from the streamer Fanum).",
  ohio: "weird or cursed. \"Only in Ohio\" means something strange happened.",
  sheesh: "said when something is impressive.",
  slay: "to do something really well.",
  ate: "did something amazingly well. \"She ate\" means she nailed it.",
  "it's giving": "it has the vibe of. \"It's giving winter\" means it feels like winter.",
  npc: "someone who acts robotic or just follows the crowd.",
  "main character": "someone who acts like they're the star of the story.",
  lowkey: "kind of, a little, or secretly.",
  highkey: "very much, openly.",
  ratio: "when a reply gets more likes than the original post, meaning people agree with the reply.",
  w: "a win.",
  l: "a loss.",
  goat: "greatest of all time.",
  based: "having a bold opinion and not caring what others think (in a good way).",
  "touch grass": "go outside, you've been online too much.",
  yap: "to talk a lot, usually about nothing.",
  yapping: "talking a lot, usually about nothing.",
  opp: "an opponent or enemy.",
  "chat is this real": "a joke way of asking if something is real, like you're asking a stream chat.",
  "6 7": "a meme from the song \"Doot Doot (6 7)\". People say \"six seven\" as a random joke.",
  "67": "a meme from the song \"Doot Doot (6 7)\". People say \"six seven\" as a random joke.",
  brainrot: "silly internet content (or slang) that's so dumb it rots your brain.",
  ick: "something small that suddenly makes you not like someone.",
  "rent free": "when you can't stop thinking about something.",
  "understood the assignment": "did exactly what was needed, and did it well.",
  "glow up": "getting way better looking or better over time.",
  tea: "gossip. \"Spill the tea\" means tell me the gossip.",
  salty: "upset or bitter, often after losing.",
  tryhard: "someone trying way too hard to win.",
  sweaty: "a player who plays super seriously and competitively.",
  sweat: "a player who plays super seriously and competitively.",
  pookie: "a cute nickname for someone you like.",
  mewing: "a jaw exercise trend. People do a \"shh\" gesture to say they're mewing and can't talk.",
  looksmaxxing: "trying to look as good as possible.",
  "crash out": "losing your temper or making a bad decision because you're upset.",
  "crashing out": "losing your temper or making a bad decision because you're upset.",
  goofy: "silly or dumb.",
  valid: "acceptable or good.",
  vibe: "a feeling or mood. \"Vibing\" means relaxing and enjoying it.",
  bruh: "said when something is dumb or disappointing.",
  "say less": "got it, you don't need to explain more.",
  "it's over": "there's no hope left (usually a joke).",
  "we're so back": "things are good again (the opposite of \"it's over\").",
  gg: "good game.",
  ez: "easy, often used to tease someone after beating them.",
  "skill issue": "you lost because you're not good enough (teasing).",
  diff: "a big skill difference. \"Jungle diff\" means one player was way better.",
  unc: "short for uncle, a joke name for someone acting old.",
  zesty: "acting flashy or extra.",
  chopped: "ugly or not looking good.",
  tuff: "cool or impressive (\"that's tuff\").",
  "aura points": "points of respect you gain or lose for what you do."
};

// Slang terms that appear in a message (longest first so "no cap" wins over "cap").
function slangIn(text) {
  const t = ` ${String(text || "").toLowerCase().replace(/[^a-z0-9' ]/g, " ").replace(/\s+/g, " ")} `;
  const found = [];
  for (const term of Object.keys(SLANG).sort((a, b) => b.length - a.length)) {
    if (t.includes(` ${term} `) && !found.some((f) => f.includes(term))) found.push(term);
  }
  return found;
}

// "what does rizz mean", "whats rizz", "define rizz", "meaning of rizz" -> the definition.
function slangQuestion(text) {
  const t = String(text || "").toLowerCase();
  if (!/\b(mean|meaning|means|define|definition|what('?s| is| does| are)|whats)\b/.test(t)) return null;
  const terms = slangIn(t);
  if (!terms.length) return null;
  return terms
    .slice(0, 3)
    .map((term) => `**${term}** means ${SLANG[term]}`)
    .join("\n");
}

module.exports = { isBadWords, hasSlur, hasCurse, SLANG, slangIn, slangQuestion };
