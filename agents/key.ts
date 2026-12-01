// Gemmer OpenRouter-nøglen i macOS' nøglering, så den ikke skal ligge i en fil.
//   npm run agents:key            gem eller udskift nøglen (du bliver spurgt; den vises ikke)
//   npm run agents:key -- --check se om der er en nøgle (uden at vise den)
//   npm run agents:key -- --delete fjern nøglen
import { spawnSync } from 'node:child_process';
import { userInfo } from 'node:os';
import { KEYCHAIN_SERVICE } from './config';

if (process.platform !== 'darwin') {
  console.error('Nøgleringen findes kun på macOS. Brug OPENROUTER_API_KEY i agents/.env i stedet.');
  process.exit(1);
}
const account = userInfo().username;
const arg = process.argv[2];
const run = (a: string[]) => spawnSync('security', a, { stdio: 'inherit' }).status ?? 1;

if (arg === '--check') {
  const found = spawnSync('security', ['find-generic-password', '-s', KEYCHAIN_SERVICE], { stdio: 'ignore' }).status === 0;
  console.log(found ? `Der ligger en nøgle i nøgleringen under «${KEYCHAIN_SERVICE}».` : `Ingen nøgle under «${KEYCHAIN_SERVICE}». Kør: npm run agents:key`);
  process.exit(found ? 0 : 1);
} else if (arg === '--delete') {
  process.exit(run(['delete-generic-password', '-s', KEYCHAIN_SERVICE, '-a', account]));
} else {
  console.log(`Indsæt din OpenRouter-nøgle (fra https://openrouter.ai/keys). Den gemmes i nøgleringen under «${KEYCHAIN_SERVICE}».`);
  // -w som sidste argument uden værdi: security spørger selv, så nøglen hverken står i kommandolinjen eller historikken.
  const status = run(['add-generic-password', '-U', '-s', KEYCHAIN_SERVICE, '-a', account, '-l', 'OpenRouter API key (ev-guide agenter)', '-w']);
  console.log(status === 0 ? 'Gemt.' : 'Nøglen blev ikke gemt.');
  process.exit(status);
}
