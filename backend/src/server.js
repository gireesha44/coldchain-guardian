import app from './app.js';
import { env } from './config/env.js';

const server = app.listen(env.port, () => {
  console.log(
    `ColdChain Guardian backend running in ${env.nodeEnv} mode on http://localhost:${env.port}`
  );
});

server.on('error', (error) => {
  console.error('Failed to start backend server:', error.message);
  process.exit(1);
});
