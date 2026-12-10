// Server Entry Point: validate auth env, connect DB, start HTTP server

import { assertAuthEnv, env } from './src/config/env.js';
import connectDB from './src/config/db.js';
import app from './src/app.js';

// --- Startup ---
assertAuthEnv();
connectDB();

// --- Start Server ---
app.listen(env.port, () => {
  console.log(`Server running on http://localhost:${env.port}`);
});
