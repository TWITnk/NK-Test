import { loadConfig } from './src/config.js';
import { buildNotifiers } from './src/notifiers/index.js';
import { startWatchers } from './src/watcher.js';

const configPath = process.argv[2];

let config;
try {
  config = loadConfig(configPath);
} catch (err) {
  console.error(`Config-Fehler: ${err.message}`);
  process.exit(1);
}

const notifiers = buildNotifiers(config.notifiers);
const stop = startWatchers(config.targets, notifiers);

process.on('SIGINT', () => {
  console.log('\nBeende Watcher...');
  stop();
  process.exit(0);
});
