const { env, assertConfig } = require('./config/env');
const { connectDb } = require('./config/db');
const app = require('./app');
const { runDueWork } = require('./services/notifications');

async function main() {
  assertConfig();
  await connectDb();
  app.listen(env.port, (error) => {
    if (error) {
      console.error(
        error.code === 'EADDRINUSE'
          ? `Port ${env.port} is already in use. Close the other ReddBus server terminal, then start this one again.`
          : `The server could not start: ${error.message}`
      );
      process.exit(1);
    }
    console.log(`ReddBus API is running on http://localhost:${env.port}`);
    if (!env.push.publicKey) console.log('Push messages are off. Run "npm run setup", then start the server again.');
  });
  // Reminders and second attempts. On Vercel see routes/cron.js.
  setInterval(() => {
    runDueWork().catch((error) => console.error('Reminders and retries stopped:', error.message));
  }, 30 * 1000);
}

main().catch((error) => {
  console.error(`\nThe server could not start.\n${error.message}\n`);
  process.exit(1);
});
