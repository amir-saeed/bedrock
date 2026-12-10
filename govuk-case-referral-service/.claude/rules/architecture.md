# Architecture

Keep a modular monolith. Route definitions compose middleware and controllers. Controllers translate HTTP requests into validated service inputs and choose a response. Services own referral rules. Repositories alone execute parameterised SQLite operations. Pass a database dependency into the application factory for isolation.

Read and validate configuration at startup. Keep listening and graceful shutdown in server.ts. Route unexpected errors through a central handler and expose a safe response.
