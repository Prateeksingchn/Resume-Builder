/**
 * The one Prisma client for the server. Node.js runtime only: never import this from
 * middleware or a client component.
 *
 * The client is created on first use, not when this module is imported. `next build`
 * imports every route module to collect page data, and must not need DATABASE_URL to do
 * that (a build environment such as Vercel's may not have it). A missing DATABASE_URL still
 * fails clearly, on the first query.
 *
 * The client is cached on globalThis: in development Next.js reloads modules on every
 * change, and this avoids opening a new connection pool each time.
 */
import 'server-only';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';

function createClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is not set. Add it to .env.local (see .env.example).');
  }
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function getClient(): PrismaClient {
  return (globalForPrisma.prisma ??= createClient());
}

/**
 * Use exactly like a PrismaClient (`prisma.user.findUnique(…)`, `prisma.$transaction(…)`).
 * The real client is created by the first property access.
 */
export const prisma = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = getClient();
    const value = Reflect.get(client, prop, client);
    return typeof value === 'function' ? value.bind(client) : value;
  },
});
