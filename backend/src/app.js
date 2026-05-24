const express = require("express");
const cors = require("cors");
const env = require("./config/env");
const { connectDb } = require("./config/db");
const deploymentRoutes = require("./routes/deploymentRoutes");

const app = express();

app.use(cors());
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ success: true, message: "API is healthy" });
});

app.use("/api", deploymentRoutes);

app.use((error, _req, res, _next) => {
  console.error("Unhandled API error:", error);
  res.status(500).json({ success: false, message: "Internal server error" });
});

async function startServer() {
  await connectDb(env.mongoUri);
  app.listen(env.port, () => {
    console.log(`API listening on port ${env.port}`);
  });
}

startServer().catch((error) => {
  console.error("Failed to start API server:", error);
  process.exit(1);
});

module.exports = app;
