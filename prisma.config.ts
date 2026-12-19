// Prisma CLI config (migrate, studio, generate). Next.js reads .env.local on its own, but the
// Prisma CLI does not, so load it here first; .env is a fallback.
import { config } from 'dotenv';
import { defineConfig } from 'prisma/config';

config({ path: '.env.local', quiet: true });
config({ path: '.env', quiet: true });

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    // Migrations need a direct (unpooled) connection (DATABASE_URL_UNPOOLED, as `neon init` names it); Neon's pooler (PgBouncer) can break
    // the schema engine's session-level statements. The app itself uses DATABASE_URL.
    url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? '',
  },
});
