import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.resolve(__dirname, '../backend/package.json'));
const EmbeddedPostgres = require('embedded-postgres').default;

const dataDir = path.resolve(__dirname, '../.pgdata');
const port = Number(process.env.PG_PORT || 5432);

async function run() {
  const pg = new EmbeddedPostgres({
    databaseDir: dataDir,
    user: 'postgres',
    password: 'postgres',
    port,
    persistent: true,
    initdbFlags: ['-E', 'UTF8', '--no-locale'],
    onLog: (msg) => {
      if (String(msg).toLowerCase().includes('error')) {
        console.error('[PG]', msg);
      }
    },
  });

  try {
    await pg.initialise();
  } catch (err) {
    // Déjà initialisé si .pgdata existe déjà
    if (!String(err?.message || '').includes('already exists')) {
      console.log('ℹ️ Réutilisation du répertoire PostgreSQL existant:', dataDir);
    }
  }

  await pg.start();

  try {
    await pg.createDatabase('aurie');
    console.log('✅ Base de données PostgreSQL "aurie" créée.');
  } catch {
    console.log('ℹ️ Base de données PostgreSQL "aurie" déjà existante.');
  }

  console.log(`🐘 PostgreSQL local prêt sur postgresql://postgres:postgres@localhost:${port}/aurie`);

  const stop = async () => {
    console.log('🛑 Arrêt de PostgreSQL local...');
    await pg.stop();
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

run().catch((err) => {
  console.error('❌ Impossible de démarrer PostgreSQL local:', err);
  process.exit(1);
});
