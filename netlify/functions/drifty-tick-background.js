// Drifty background run: checks Discord every 3 seconds for about a minute (started once a minute by drifty.js).

const { bindStore, blobsStore } = require("./_lib/store");
const { runCheck } = require("./_lib/drifty-check");
const { warmUp, getLastCloudError } = require("./_lib/drifty-ai");
const { tickKey } = require("./drifty");

const INTERVAL_MS = 3 * 1000;
const RUN_MS = 55 * 1000; // the next minute's run takes over after this
const LOCK_KEY = "drifty-lock";
const LOCK_MS = 70 * 1000; // a run that started less than this long ago is still going (if it crashed, the lock runs out)

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

exports.handler = async (event) => {
  const key = event?.headers?.["x-drifty-key"] || event?.headers?.["X-Drifty-Key"];
  if (key !== tickKey()) return { statusCode: 403, body: "no" };
  bindStore(event);
  // Only one run at a time, so two runs can't answer the same message.
  // If the last run is just finishing, wait for it (up to 15 seconds) instead of skipping a whole minute.
  const readLock = () => blobsStore().get(LOCK_KEY, { type: "json", consistency: "strong" }).catch(() => null);
  const arrived = Date.now();
  while ((await readLock())?.until > Date.now()) {
    if (Date.now() - arrived > 15 * 1000) return { statusCode: 200, body: "already running" };
    await sleep(1000);
  }
  const start = Date.now();
  await blobsStore().setJSON(LOCK_KEY, { until: start + LOCK_MS });
  // Load the AI models first and save how it went (read it with: netlify blobs:get drift-pvp drifty-debug).
  const saveDebug = (status) =>
    blobsStore()
      .setJSON("drifty-debug", { at: new Date().toISOString(), warmUpMs: Date.now() - start, ...status })
      .catch(() => {});
  const warm = await warmUp(saveDebug);
  await saveDebug(warm);
  const cache = {};
  for (let i = 0; ; i += 1) {
    const wait = start + i * INTERVAL_MS - Date.now();
    if (wait > 0) await sleep(wait);
    if (Date.now() - start > RUN_MS) break;
    try {
      const result = await runCheck(cache);
      if (!/handled 0$/.test(result)) console.log(`drifty check ${i + 1}: ${result}`);
    } catch (error) {
      console.error("drifty check failed", error); // caught so Netlify doesn't retry the whole run
    }
  }
  await saveDebug({ ...warm, lastCloudError: getLastCloudError() });
  await blobsStore().setJSON(LOCK_KEY, { until: 0 }).catch(() => {});
  return { statusCode: 200, body: "done" };
};
