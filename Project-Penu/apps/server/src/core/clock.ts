/** Abstraction over time so business rules (deadlines, flash deals) are testable. */
export interface Clock { now(): Date }
export const systemClock: Clock = { now: () => new Date() };
export const iso = (d: Date = new Date()) => d.toISOString();
export const addDays = (d: Date, days: number) => new Date(d.getTime() + days * 86_400_000);
