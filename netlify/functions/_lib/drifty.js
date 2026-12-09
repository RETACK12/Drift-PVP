// Drifty's answers. Each answer has keywords (exact matching) and example questions
// (used by the small free AI matcher in drifty-ai.js).

const GREETING = "Hi, I'm **Drifty**! Ping me or reply to me with a question about Drift PVP (realm code, commands, kits, ranked, Drift+, rules...).";
const UNKNOWN =
  "I'm not sure about that one. Try asking with different words, ask in the server, or check https://driftpvp.com.";

const ANSWERS = [
  {
    keys: ["realm", "code", "join", "ip", "address", "how to play", "where do i play"],
    answer: "The realm code is **8QVgDigfXr7aMc4**. In Minecraft Bedrock go to **Play → Realms → Join Realm** and paste it."
  },
  {
    keys: ["drift+", "drift plus", "driftplus", "perk", "boost", "nitro"],
    answer:
      "**Drift+** gives you 3 extra kit slots, more customization options, Drift+ exclusive titles and more.\n" +
      "Get it by **boosting the Discord** or **becoming staff**. Removing your boost (or losing staff) removes Drift+, and Drift+ members can still be banned."
  },
  {
    keys: ["rule", "allowed", "swear", "cuss", "promo", "advertis"],
    answer:
      "**Rules:** no inappropriate language (swearing is fine if not aimed at someone, slurs are banned), no NSFW, no spamming, no doxing, no toxicity, " +
      "no asking for staff, no promotion, no lagging the game, no hacking/cheating, no griefing spawn, no loopholes. Staff can ban anyone for breaking any rule."
  },
  {
    keys: ["appeal", "unban", "banned", "ban "],
    answer: "The website says bans aren't appealed. If your ban message in game says you can appeal, follow what it says."
  },
  {
    keys: ["staff", "mod ", "moderator", "apply", "application"],
    answer: "Staff applications aren't always open. Please don't ask for staff in chat (it's a rule). Watch the Discord for when applications open."
  },
  {
    keys: ["duel", "1v1", "challenge", "fight someone", "request"],
    answer:
      "Type `/duels` for the duels menu, or `/duel request <player>` to challenge someone. They answer with `/duel accept` or `/duel deny`. `/duel inbox` shows your requests."
  },
  {
    keys: ["team duel", "teams", "2v2", "outnumbered"],
    answer: "Team duels let you play on even teams or take an outnumbered fight. Start one from the `/duels` menu."
  },
  {
    keys: ["kit", "loadout", "inventory", "layout", "kit editor"],
    answer:
      "Type `/kits` to open the kits menu and edit your personal kits, or `/kit <slot>` to load one. Kits can't be loaded while you're in combat."
  },
  {
    keys: ["ranked", "elo", "rank", "leaderboard", "tier"],
    answer: "Type `/ranked` to join a ranked queue. Winning gives you elo, and your rank or elo shows on your nametag next to the kit's emoji."
  },
  {
    keys: ["queue", "unranked", "matchmaking"],
    answer: "Type `/queue` to join a queue, and `/leave` to get out of it."
  },
  {
    keys: ["ffa", "free for all"],
    answer: "Type `/ffa` to pick an FFA arena. Use `/leave` to get out (not while you're in combat)."
  },
  {
    keys: ["spectate", "watch"],
    answer: "Type `/spectate` to watch a match, and `/leave` to stop spectating."
  },
  {
    keys: ["combat", "combat log", "logging", "spawn", "lobby", "/spawn"],
    answer:
      "A hit puts you in combat for a short time. While in combat you can't use `/spawn` or load kits, and logging out kills you. Out of combat, `/spawn` takes you back to spawn."
  },
  {
    keys: ["ping", "action bar", "actionbar", "setting", "option", "round score", "display"],
    answer: "Type `/settings` to change the ping display style, the combat display and the round score on your action bar."
  },
  {
    keys: ["stat", "wins", "kills", "k/d", "kd"],
    answer: "Type `/stats` to see your stats."
  },
  {
    keys: ["inbox", "mail", "message"],
    answer: "Type `/inbox` to open your inbox (duel requests and more)."
  },
  {
    keys: ["command", "cmd", "what can i type"],
    answer:
      "**Commands:** `/duels`, `/duel request <player>`, `/duel accept`, `/duel deny`, `/kits`, `/kit <slot>`, `/queue`, `/ranked`, `/ffa`, `/spectate`, " +
      "`/leave`, `/spawn`, `/inbox`, `/stats`, `/settings`. Some can be turned off by the server admins."
  },
  {
    keys: ["remember", "memory", "forgot", "forget"],
    answer:
      "I only remember the last 16 messages people sent me in each channel (and my replies), and I forget anything older than 20 hours. " +
      "So if it's been a while or a lot has been said since, I won't remember it. Just remind me!"
  },
  {
    keys: ["mode", "gamemode", "what is drift", "what's drift", "about"],
    answer:
      "Drift PVP is a Minecraft Bedrock PVP realm with its own duels plugin. Modes: **1v1 duels**, **team duels** and **FFA**, plus ranked queues. Realm code: **8QVgDigfXr7aMc4**."
  },
  {
    keys: ["npc", "skin", "illegal item", "generator", "pack", "addon", "add-on"],
    answer:
      "The **Packs** tab on https://driftpvp.com has a Player NPC generator (turns skin PNGs into an NPC skin pack) and an illegal item generator (pick items and enchants, download a behavior pack)."
  },
  {
    keys: ["update", "patch", "changelog", "new"],
    answer: "The latest plugin updates are on the **Updates** tab at https://driftpvp.com and in the updates channel."
  },
  {
    keys: ["event", "tournament"],
    answer: "Upcoming events are on the **Events** tab at https://driftpvp.com and in the events channel."
  },
  {
    keys: ["merch", "shirt", "hoodie", "shop"],
    answer: "Check the **Merch** tab at https://driftpvp.com."
  },
  {
    keys: ["website", "site", "link"],
    answer: "The website is https://driftpvp.com (realm code, rules, updates, events, Drift+, packs and merch)."
  }
];

// Example questions per answer (keyed by the answer's first keyword), so the AI matcher
// understands other wordings. Add more examples to make an answer easier to find.
const EXAMPLES = {
  realm: ["what is the realm code", "how do i join the server", "how can i play on drift", "whats the server ip", "can i join"],
  "drift+": ["how do i get drift plus", "what does drift+ give you", "what are the perks", "is drift+ worth it", "what do boosters get", "how do i get plus", "how do i get the plus rank"],
  rule: ["can i hack", "is hacking allowed", "can i use cheats or clients", "what are the rules", "am i allowed to swear", "can i say bad words", "can i curse", "can i advertise my server", "what am i not allowed to do"],
  appeal: ["how do i get unbanned", "can i appeal my ban", "i got banned unfairly", "why was i banned"],
  staff: ["how do i become staff", "are staff applications open", "can i be a mod", "how to apply for staff"],
  duel: ["how do i duel someone", "how do i fight my friend", "how do i accept a duel", "how do i send a duel request"],
  "team duel": ["how do team duels work", "can we do 2v2", "can i fight with my friends against others"],
  kit: ["how do i edit my kit", "how do i change my inventory layout", "how do i save a kit", "how do i load my kit"],
  ranked: ["how does ranked work", "how do i get elo", "how do i rank up", "what is my rank"],
  queue: ["what does /leave do", "how do i leave", "how do i find a match", "how do i join a queue", "how do i leave the queue"],
  ffa: ["how do i play free for all", "where is ffa", "how do i join ffa"],
  spectate: ["how do i watch a match", "can i spectate my friend"],
  combat: ["why cant i go to spawn", "what happens if i log out in combat", "how long is combat", "how do i get back to the lobby"],
  ping: ["how do i show my ping", "how do i turn off the combat timer", "how do i change my action bar", "where are the settings"],
  stat: ["how do i see my stats", "how many wins do i have", "what is my kd"],
  inbox: ["where are my duel requests", "how do i check my inbox"],
  command: ["what commands are there", "what can i do", "help me", "list of commands"],
  mode: ["what is drift pvp", "what game modes are there", "what is this server about"],
  npc: ["how do i make an npc skin pack", "what is the illegal item generator", "where are the packs"],
  update: ["what version is the plugin", "when was the last update", "what's new", "what are the latest updates", "where is the changelog"],
  event: ["are there any events", "when is the next tournament"],
  remember: ["why don't you remember", "do you remember what i said", "why did you forget", "how long is your memory", "you forgot what i asked"],
  merch: ["is there merch", "where can i buy a shirt"],
  website: ["what is the website", "send the link"]
};

function cleanQuestion(text, botId) {
  return String(text || "")
    .replace(new RegExp(`<@!?${botId}>`, "g"), "")
    .replace(/<@!?\d+>|<@&\d+>|<#\d+>/g, "")
    .trim();
}

function normalize(question) {
  return ` ${String(question || "").toLowerCase().replace(/[?!.,]/g, " ").replace(/s+/g, " ")} `;
}

// Best keyword match: { item, score } (score 0 = no keyword matched).
function keywordMatch(question) {
  const q = normalize(question);
  let best = null;
  let bestScore = 0;
  for (const item of ANSWERS) {
    let score = 0;
    for (const key of item.keys) {
      const hit = item.whole ? q.includes(` ${key} `) : q.includes(key);
      if (hit) score += key.length; // longer keyword matches count for more
    }
    if (score > bestScore) {
      best = item;
      bestScore = score;
    }
  }
  return { item: best, score: bestScore };
}

// Keyword-only answer (used when the AI can't load).
function answerFor(question) {
  if (!normalize(question).trim()) return GREETING;
  return keywordMatch(question).item?.answer || UNKNOWN;
}

module.exports = { ANSWERS, EXAMPLES, GREETING, UNKNOWN, answerFor, keywordMatch, cleanQuestion };
