// Drifty background run: checks Discord 4 times, 15 seconds apart (started once a minute by drifty.js).

const { bindStore, blobsStore } = require("./_lib/store");
const { runCheck } = require("./_lib/drifty-check");
const { warmUp, getLastCloudError } = require("./_lib/drifty-ai");
const { tickKey } = require("./drifty");

const CHECKS = 4;
const INTERVAL_MS = 15 * 1000;
const LOCK_KEY = "drifty-lock";
const LOCK_MS = 75 * 1000; // a run that started less than this long ago is still going

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

exports.handler = async (event) => {
  const key = event?.headers?.["x-drifty-key"] || event?.headers?.["X-Drifty-Key"];
  if (key !== tickKey()) return { statusCode: 403, body: "no" };
  bindStore(event);
  const start = Date.now();
  // Only one run at a time, so two runs can't answer the same message.
  const lock = await blobsStore().get(LOCK_KEY, { type: "json", consistency: "strong" }).catch(() => null);
  if (lock?.until > start) return { statusCode: 200, body: "already running" };
  await blobsStore().setJSON(LOCK_KEY, { until: start + LOCK_MS });
  // Load the AI models first and save how it went (read it with: netlify blobs:get drift-pvp drifty-debug).
  const saveDebug = (status) =>
    blobsStore()
      .setJSON("drifty-debug", { at: new Date().toISOString(), warmUpMs: Date.now() - start, ...status })
      .catch(() => {});
  const warm = await warmUp(saveDebug);
  await saveDebug(warm);
  for (let i = 0; i < CHECKS; i += 1) {
    const wait = start + i * INTERVAL_MS - Date.now();
    if (wait > 0) await sleep(wait);
    if (Date.now() - start > 55 * 1000) break; // the next minute's run takes over
    try {
      console.log(`drifty check ${i + 1}: ${await runCheck()}`);
    } catch (error) {
      console.error("drifty check failed", error); // caught so Netlify doesn't retry the whole run
    }
  }
  await saveDebug({ ...warm, lastCloudError: getLastCloudError() });
  await blobsStore().setJSON(LOCK_KEY, { until: 0 }).catch(() => {});
  return { statusCode: 200, body: "done" };
};
