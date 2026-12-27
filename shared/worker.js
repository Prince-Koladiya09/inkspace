// Serialize runs and keep failures observable without stopping subsequent ticks.
module.exports = function schedule(job, delay, logger) {
  let stopped = false;
  let timer;
  async function tick() {
    try { await job(); }
    catch (err) { logger.error(job.name + ': ' + err.message); }
    if (!stopped) timer = setTimeout(tick, delay);
  }
  tick();
  return () => { stopped = true; clearTimeout(timer); };
};
