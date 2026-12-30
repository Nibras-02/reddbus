const { env, assertConfig } = require('./config/env');
const { connectDb } = require('./config/db');
const app = require('./app');

async function main() {
  assertConfig();
  await connectDb();
  app.listen(env.port, () => {
    console.log(`ReddBus API is running on http://localhost:${env.port}`);
  });
}

main().catch((error) => {
  console.error(`\nThe server could not start.\n${error.message}\n`);
  process.exit(1);
});
