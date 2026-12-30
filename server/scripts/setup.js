// Creates server/.env with fresh random secrets. Existing values are kept.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const target = path.join(__dirname, '../.env');
const example = path.join(__dirname, '../.env.example');

const isNew = !fs.existsSync(target);
let text = fs.readFileSync(isNew ? example : target, 'utf8');

const easyPassword = () => `Bus${crypto.randomBytes(5).toString('hex')}7`;
const defaults = {
  JWT_SECRET: crypto.randomBytes(48).toString('hex'),
  ADMIN_PASSWORD: easyPassword(),
  DEMO_PASSWORD: easyPassword(),
};
const added = [];
for (const [key, value] of Object.entries(defaults)) {
  const emptyLine = new RegExp(`^${key}=[ \\t]*$`, 'm');
  if (emptyLine.test(text)) text = text.replace(emptyLine, `${key}=${value}`);
  else if (!new RegExp(`^${key}=`, 'm').test(text)) text += `\n${key}=${value}\n`;
  else continue;
  added.push(key);
}
fs.writeFileSync(target, text);

console.log(isNew ? 'Created server/.env' : 'Checked server/.env');
if (added.length) console.log(`New values: ${added.join(', ')}`);
console.log('Open server/.env to see the admin and demo passwords.');
