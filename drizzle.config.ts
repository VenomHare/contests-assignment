import { defineConfig } from "drizzle-kit";

export default defineConfig({
    dialect: "postgresql",
    schema: "./src/db/schema.ts",
    dbCredentials: {
        url: "postgresql://root:mypassword@localhost:5432/postgres"
    },
    migrations: {
        table: '__drizzle_migrations', 
        schema: 'public', // used in PostgreSQL only, `drizzle` by default
    },
    verbose: true
});
