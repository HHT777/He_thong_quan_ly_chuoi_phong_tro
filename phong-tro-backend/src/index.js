require("dotenv").config();
require("./config/environment").assertRuntimeAuthConfig();
const app = require("./app");
const sequelize = require("./config/database");
const { initCronJobs } = require("./jobs/cron.jobs");
const { checkSchema, requiredSchema } = require("./services/schemaReadiness.service");
const { enabled: simulatorEnabled, warnIgnoredReset } = require("./config/paymentSimulator");
const { syncSchemaIfApproved } = require("./config/testDatabaseSafety");

const PORT = process.env.PORT || 3001;
warnIgnoredReset();

// Inspect the existing schema before any optional test/development sync.
sequelize.authenticate()
  .then(async () => {
    console.log("✓ Database connected successfully");
    const schema = await checkSchema(sequelize, requiredSchema("core"));
    app.locals.schemaReady = schema.ready;
    if (!schema.ready) console.error("DB_SCHEMA_OUTDATED missing schema objects:", schema.missing);
    if (schema.ready && simulatorEnabled()) {
      const simulatorSchema = await checkSchema(sequelize, requiredSchema("simulator"));
      app.locals.paymentSimulatorReady = simulatorSchema.ready;
      if (!simulatorSchema.ready) console.error("PAYMENT_SIMULATOR_SCHEMA_OUTDATED", simulatorSchema.missing);
    }
    const synced = await syncSchemaIfApproved(sequelize, process.env, console, { schemaReady: schema.ready });
    console.log(
      synced
        ? "✓ Database schema synced"
        : "✓ Database schema sync skipped",
    );
    // Do not run jobs against an incomplete schema.
    if (schema.ready) initCronJobs({ paymentSimulatorReady: app.locals.paymentSimulatorReady });

    const server = app.listen(PORT, () => {
      console.log(`\n✓ Server is running on port ${PORT}`);
      console.log(`✓ API URL: http://localhost:${PORT}`);
    });
    server.on("error", async (error) => {
      if (error.code === "EADDRINUSE") {
        console.error(`[API] Cổng ${PORT} đã được sử dụng. Kiểm tra http://127.0.0.1:${PORT}/health và dừng đúng tiến trình cũ trước khi khởi động lại.`);
      } else {
        console.error("[API] Không thể mở cổng:", error);
      }
      try { await sequelize.close(); } catch {}
      process.exit(1);
    });
  })
  .catch((err) => {
    console.error("✗ Error syncing database:", err);
    process.exit(1);
  });

// Handle graceful shutdown
process.on("SIGINT", () => {
  console.log("\n✓ Shutting down gracefully...");
  sequelize.close();
  process.exit(0);
});
