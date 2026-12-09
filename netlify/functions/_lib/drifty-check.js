// One Drifty check: finds new messages that ping the bot or reply to it, and answers them.
// Each person gets 1 answer every 30 seconds; extra questions get a ⏳ reaction.

const { discordFetch, listGuildChannels } = require("./discord");
const { blobsStore } = require("./store");
const { cleanQuestion } = require("./drifty");
const { replyFor, CLEAN } = require("./drifty-ai");
const { hasSlur } = require("./drifty-words");

const STATE_KEY = "drifty";
const MEMORY_KEY = "drifty-memory"; // { channelId: [{ role, name, text, at }] }, the last MEMORY_SIZE messages
const MEMORY_SIZE = 16;
const MEMORY_HOURS = 20; // messages older than this are forgotten
const COOLDOWN_MS = 30 * 1000;
const TEXT_CHANNEL_TYPES = new Set([0, 5]); // text and announcement channels
const BATCH = 8; // channels checked at the same time

async function readState() {
  try {
    const state = await blobsStore().get(STATE_KEY, { type: "json", consistency: "strong" });
    if (state && typeof state === "object") {
      state.channels ||= {};
      state.cooldowns ||= {};
      return state;
    }
  } catch (error) {
    console.error("drifty state read failed", error);
  }
  return { channels: {}, cooldowns: {}, nickSet: false };
}

async function channelsToWatch(guildId) {
  const fixed = String(process.env.DRIFTY_CHANNEL_IDS || "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  if (fixed.length) return fixed;
  const channels = await listGuildChannels(guildId);
  return channels.filter((c) => TEXT_CHANNEL_TYPES.has(c.type)).map((c) => c.id);
}

// New messages in a channel since the last check, oldest first.
// The first time a channel is seen, only its newest message ID is saved (old messages are skipped).
async function newMessages(channelId, lastId) {
  const query = lastId ? `?limit=50&after=${lastId}` : "?limit=1";
  const batch = await discordFetch(`/channels/${channelId}/messages${query}`);
  if (!Array.isArray(batch) || !batch.length) return { messages: [], newest: lastId };
  const sorted = [...batch].sort((a, b) => (BigInt(a.id) < BigInt(b.id) ? -1 : 1));
  return { messages: lastId ? sorted : [], newest: sorted[sorted.length - 1].id };
}

function isForDrifty(message, botId) {
  if (message.author?.bot) return false;
  const pinged = (message.mentions || []).some((user) => user.id === botId);
  const repliedToBot = message.referenced_message?.author?.id === botId;
  return pinged || repliedToBot;
}

function displayName(message) {
  return message.member?.nick || message.author?.global_name || message.author?.username || "someone";
}

async function answer(channelId, message, botId, state, now, memory) {
  const userId = message.author.id;
  const last = state.cooldowns[userId] || 0;
  if (now - last < COOLDOWN_MS) {
    await discordFetch(`/channels/${channelId}/messages/${message.id}/reactions/${encodeURIComponent("⏳")}/@me`, {
      method: "PUT"
    }).catch(() => {});
    return;
  }
  state.cooldowns[userId] = now;
  // Show "Drifty is typing..." while it thinks (Discord shows it for 10 seconds, so keep it going).
  const typing = () => discordFetch(`/channels/${channelId}/typing`, { method: "POST" }).catch(() => {});
  typing();
  const typingTimer = setInterval(typing, 8000);
  try {
    await reply(channelId, message, botId, memory, now);
  } finally {
    clearInterval(typingTimer);
  }
}

async function reply(channelId, message, botId, memory, now) {
  const earlier = message.referenced_message?.author?.id === botId ? message.referenced_message.content : null;
  const question = cleanQuestion(message.content, botId);
  const name = displayName(message);
  const cutoff = now - MEMORY_HOURS * 60 * 60 * 1000;
  const history = (memory[channelId] || []).filter((item) => (item.at || 0) >= cutoff);
  const answerText = await replyFor(question, earlier, { history, name });
  await discordFetch(`/channels/${channelId}/messages`, {
    method: "POST",
    body: JSON.stringify({
      content: answerText.slice(0, 1900),
      message_reference: { message_id: message.id, fail_if_not_exists: false },
      allowed_mentions: { parse: [], replied_user: true } // pings the person it replies to, nobody else
    })
  });
  // Remember this exchange (but not slurs or blocked replies) so follow-ups like "add emojis to it" work.
  if (question && answerText !== CLEAN && !hasSlur(question)) {
    memory[channelId] = [
      ...history,
      { role: "user", name, text: question.slice(0, 1000), at: now },
      { role: "assistant", text: answerText.slice(0, 1500), at: now }
    ].slice(-MEMORY_SIZE);
    memory.changed = true;
  }
}

async function readMemory() {
  try {
    const memory = await blobsStore().get(MEMORY_KEY, { type: "json", consistency: "strong" });
    if (memory && typeof memory === "object") return memory;
  } catch (error) {
    console.error("drifty memory read failed", error);
  }
  return {};
}

async function setNickname(guildId, state) {
  if (state.nickSet) return;
  try {
    await discordFetch(`/guilds/${guildId}/members/@me`, {
      method: "PATCH",
      body: JSON.stringify({ nick: "Drifty" })
    });
    state.nickSet = true;
  } catch (error) {
    console.error("drifty nickname", error.message);
  }
}

// `cache` lives for one background run, so the channel list is only loaded once per run.
async function runCheck(cache = {}) {
  const botId = process.env.DISCORD_CLIENT_ID;
  const guildId = process.env.DISCORD_GUILD_ID;
  if (!botId || !guildId || !process.env.DISCORD_TOKEN) {
    console.error("drifty: missing DISCORD_CLIENT_ID, DISCORD_GUILD_ID or DISCORD_TOKEN");
    return "missing config";
  }

  const state = await readState();
  const before = JSON.stringify(state);
  const memory = await readMemory();
  const now = Date.now();
  // Forget messages older than MEMORY_HOURS.
  for (const [channelId, items] of Object.entries(memory)) {
    if (!Array.isArray(items)) continue;
    const kept = items.filter((item) => (item.at || 0) >= now - MEMORY_HOURS * 60 * 60 * 1000);
    if (kept.length !== items.length) {
      if (kept.length) memory[channelId] = kept;
      else delete memory[channelId];
      memory.changed = true;
    }
  }
  for (const [userId, time] of Object.entries(state.cooldowns)) {
    if (now - time >= COOLDOWN_MS) delete state.cooldowns[userId];
  }
  await setNickname(guildId, state);

  let answered = 0;
  cache.channels ||= await channelsToWatch(guildId);
  const channels = cache.channels;
  for (let i = 0; i < channels.length; i += BATCH) {
    const results = await Promise.all(
      channels.slice(i, i + BATCH).map(async (channelId) => {
        try {
          return { channelId, ...(await newMessages(channelId, state.channels[channelId])) };
        } catch {
          return null; // no access to this channel
        }
      })
    );
    for (const result of results) {
      if (!result) continue;
      if (result.newest) state.channels[result.channelId] = result.newest;
      for (const message of result.messages) {
        if (!isForDrifty(message, botId)) continue;
        try {
          await answer(result.channelId, message, botId, state, Date.now(), memory);
          answered += 1;
        } catch (error) {
          console.error("drifty reply failed", error.message);
        }
      }
    }
  }

  if (JSON.stringify(state) !== before) await blobsStore().setJSON(STATE_KEY, state);
  if (memory.changed) {
    delete memory.changed;
    await blobsStore().setJSON(MEMORY_KEY, memory);
  }
  return `checked ${channels.length} channels, handled ${answered}`;
}

module.exports = { runCheck };
