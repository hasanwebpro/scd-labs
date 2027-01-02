import type { Container } from './container';

/** Background jobs: demo courier simulator and expiry of unpaid orders. */
export function startJobs(c: Container): () => void {
  const timers: NodeJS.Timeout[] = [];
  const interval = c.config.SHIPPING_SIMULATION_INTERVAL_MS;
  if (interval > 0) {
    timers.push(setInterval(async () => {
      try {
        const moved = await c.fulfillment.simulateTick(interval);
        if (moved) c.logger.info({ moved }, 'Demo carrier advanced parcels');
      } catch (err) { c.logger.error({ err }, 'Shipping simulation failed'); }
    }, interval));
  }
  timers.push(setInterval(async () => {
    try {
      const expired = await c.orders.expireUnpaid(30);
      if (expired) c.logger.info({ expired }, 'Cancelled unpaid orders past the payment window');
    } catch (err) { c.logger.error({ err }, 'Unpaid order expiry failed'); }
  }, 60_000));
  return () => timers.forEach(clearInterval);
}
