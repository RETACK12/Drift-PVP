// Drifty - the chat bot (no AI). Netlify runs this once a minute. It starts the background
// function drifty-tick-background, which checks Discord every 15 seconds for the next minute.

const crypto = require("crypto");

function tickKey() {
  return crypto.createHash("sha256").update(`drifty:${process.env.DISCORD_TOKEN || ""}`).digest("hex");
}

exports.tickKey = tickKey;

exports.handler = async () => {
  const site = process.env.URL || "https://driftpvp.com";
  try {
    const res = await fetch(`${site}/.netlify/functions/drifty-tick-background`, {
      method: "POST",
      headers: { "x-drifty-key": tickKey() }
    });
    return { statusCode: 200, body: `started ticks (${res.status})` };
  } catch (error) {
    console.error("drifty: could not start ticks", error);
    return { statusCode: 200, body: "start failed" };
  }
};
