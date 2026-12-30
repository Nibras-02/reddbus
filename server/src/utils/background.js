const { waitUntil } = require('@vercel/functions');

const running = new Set();

/**
 * Work that goes on after the answer was sent, so nobody waits for a mail
 * server. Vercel would stop the function at once; waitUntil keeps it awake.
 */
function inBackground(work) {
  const promise = Promise.resolve()
    .then(work)
    .catch((error) => console.error('Background work failed:', error))
    .finally(() => running.delete(promise));
  running.add(promise);
  waitUntil(promise);
}

/** Waits until all background work is done. Used by the tests. */
async function settled() {
  while (running.size) await Promise.all(running);
}

module.exports = { inBackground, settled };
