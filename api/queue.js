let busy = false;
const queue = [];

function processQueue() {
  if (busy) {
    return;
  }

  const nextItem = queue.shift();
  if (!nextItem) {
    return;
  }

  busy = true;
  const startedAt = Date.now();
  const waitMs = startedAt - nextItem.enqueuedAt;
  console.log(`[queue] Procesando request. Espera previa: ${waitMs} ms. Pendientes: ${queue.length}`);

  Promise.resolve()
    .then(nextItem.task)
    .then(nextItem.resolve)
    .catch(nextItem.reject)
    .finally(() => {
      const totalMs = Date.now() - startedAt;
      busy = false;
      console.log(`[queue] Request finalizada en ${totalMs} ms. Pendientes: ${queue.length}`);
      processQueue();
    });
}

function enqueue(task) {
  return new Promise((resolve, reject) => {
    queue.push({
      task,
      resolve,
      reject,
      enqueuedAt: Date.now()
    });

    console.log(`[queue] Request encolada. Pendientes totales: ${queue.length}`);
    processQueue();
  });
}

function getQueueState() {
  return {
    busy,
    queued: queue.length
  };
}

module.exports = {
  enqueue,
  getQueueState
};
