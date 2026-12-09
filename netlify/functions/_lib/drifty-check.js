// One Drifty check: finds new messages that ping the bot or reply to it, and answers them.
// Each person gets 1 answer every 30 seconds; extra questions get a ⏳ reaction.

const { discordFetch, listGuildChannels } = require("./discord");
const { blobsStore } = require("./store");
const { cleanQuestion } = require("./drifty");
const { replyFor } = require("./drifty-ai");

const STATE_KEY = "drifty";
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

async function answer(channelId, message, botId, state, now) {
  const userId = message.author.id;
  const last = state.cooldowns[userId] || 0;
  if (now - last < COOLDOWN_MS) {
    await discordFetch(`/channels/${channelId}/messages/${message.id}/reactions/${encodeURIComponent("⏳")}/@me`, {
      method: "PUT"
    }).catch(() => {});
    return;
  }
  state.cooldowns[userId] = now;
  const earlier = message.referenced_message?.author?.id === botId ? message.referenced_message.content : null;
  const reply = await replyFor(cleanQuestion(message.content, botId), earlier);
  await discordFetch(`/channels/${channelId}/messages`, {
    method: "POST",
    body: JSON.stringify({
      content: reply.slice(0, 1900),
      message_reference: { message_id: message.id, fail_if_not_exists: false },
      allowed_mentions: { parse: [], replied_user: false }
    })
  });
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

async function runCheck() {
  const botId = process.env.DISCORD_CLIENT_ID;
  const guildId = process.env.DISCORD_GUILD_ID;
  if (!botId || !guildId || !process.env.DISCORD_TOKEN) {
    console.error("drifty: missing DISCORD_CLIENT_ID, DISCORD_GUILD_ID or DISCORD_TOKEN");
    return "missing config";
  }

  const state = await readState();
  const now = Date.now();
  for (const [userId, time] of Object.entries(state.cooldowns)) {
    if (now - time >= COOLDOWN_MS) delete state.cooldowns[userId];
  }
  await setNickname(guildId, state);

  let answered = 0;
  const channels = await channelsToWatch(guildId);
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
          await answer(result.channelId, message, botId, state, Date.now());
          answered += 1;
        } catch (error) {
          console.error("drifty reply failed", error.message);
        }
      }
    }
  }

  await blobsStore().setJSON(STATE_KEY, state);
  return `checked ${channels.length} channels, handled ${answered}`;
}

module.exports = { runCheck };
