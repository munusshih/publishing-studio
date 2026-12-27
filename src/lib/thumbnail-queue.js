// Loading a single slide can decode up to twenty originals. Keep the main
// canvas outside this queue, and skip tiles the user scrolled straight past.
const pending = new Set();
let running = 0;

function pump() {
  while (running < 2 && pending.size) {
    const job = pending.values().next().value;
    pending.delete(job);
    running++;
    job.run().finally(() => {
      running--;
      pump();
    });
  }
}

export function queueThumbnail(run) {
  const job = { run };
  const timer = setTimeout(() => {
    pending.add(job);
    pump();
  }, 120);
  return () => {
    clearTimeout(timer);
    pending.delete(job);
  };
}
