/** Creates and drops whole databases (used by db:reset and by the tests). */
import mysql from 'mysql2/promise';

const SAFE_NAME = /^[A-Za-z0-9_]+$/; // database names cannot be sent as query parameters

export function databaseUrl(url: string, name: string): string {
  const next = new URL(url);
  next.pathname = `/${name}`;
  return next.toString();
}

async function onServer(url: string, ...statements: ((name: string) => string)[]) {
  const name = new URL(url).pathname.slice(1);
  if (!SAFE_NAME.test(name)) throw new Error(`Unsafe database name: ${name}`);
  const connection = await mysql.createConnection(databaseUrl(url, ''));
  try {
    for (const build of statements) await connection.query(build(name));
  } finally {
    await connection.end();
  }
}

const drop = (name: string) => `DROP DATABASE IF EXISTS \`${name}\``;
const create = (name: string) => `CREATE DATABASE \`${name}\` CHARACTER SET utf8mb4`;

export const recreateDatabase = (url: string) => onServer(url, drop, create);
export const dropDatabase = (url: string) => onServer(url, drop);
