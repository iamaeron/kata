import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

const migrationUrl = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!migrationUrl) throw new Error('DATABASE_URL_UNPOOLED or DATABASE_URL is not set');

export default defineConfig({
	schema: './src/lib/server/db/schema.ts',
	dialect: 'postgresql',
	// Migrations use a direct connection; app requests keep the pooled URL.
	dbCredentials: { url: migrationUrl },
	verbose: true,
	strict: true
});
