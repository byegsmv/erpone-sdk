// Development | By Gsmv | Elgun Gasimov |
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { encoding: 'utf8' }).split('\n').filter(Boolean);
const packed = JSON.parse(execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], { encoding: 'utf8' }))[0].files.map(f => f.path);

const rules = [
  ['erpone api key', /erp_[0-9a-f]{16,}/],
  ['provider key', /AIza[\w-]{30,}|gh[pousr]_\w{30,}|github_pat_\w+|sk-[\w-]{24,}|[sr]k_(live|test)_\w+|npm_\w{30,}|AKIA[0-9A-Z]{16}/],
  ['private key', /-----BEGIN [A-Z ]*PRIVATE KEY/],
  ['jwt', /eyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]{10,}/],
  ['connection string', /(postgres(ql)?|mysql|mongodb(\+srv)?|redis):\/\//],
  ['ip address', /\b(?!127\.0\.0\.1\b)(\d{1,3}\.){3}\d{1,3}\b/],
  ['phone number', /\+?994\d{9}/],
  ['tax number', /\b\d{10}\b/],
];
const forbidden = /(^|\/)(\.env(?!\.example$)|.*\.(pem|key|p12|pfx|db|sql))$/;
const allowedInPackage = /^(dist\/|README|SECURITY\.md|LICENSE|package\.json)/;

const problems = [];
for (const file of new Set([...files, ...packed])) {
  if (forbidden.test(file)) problems.push(`${file}: forbidden file`);
  if (file === 'scripts/leak-check.mjs' || file === 'package-lock.json') continue;
  const text = readFileSync(file, 'utf8');
  for (const [name, re] of rules) if (re.test(text)) problems.push(`${file}: ${name}`);
}
for (const file of packed) if (!allowedInPackage.test(file)) problems.push(`${file}: must not be published`);

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`leak-check: ${files.length} repository files and ${packed.length} package files are clean`);
