import { loadEnv } from './config/env';
import { createApp } from './app';

const env = loadEnv();
const app = createApp();

app.listen(env.port, () => {
  console.log(`Server listening on http://localhost:${env.port}`);
});
