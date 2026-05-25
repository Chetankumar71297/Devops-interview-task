const http = require("http");
const env = require("./src/config/env");
const { connectDb } = require("./src/config/db");
const { createDeploymentWorker } = require("./src/workers/deploymentWorker");

function startHealthServer() {
  const port = Number(process.env.PORT || env.port || 5000);

  const server = http.createServer((req, res) => {
    if (req.url === "/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ success: true, message: "Worker is healthy" }));
      return;
    }

    res.writeHead(200, { "Content-Type": "text/plain" });
    res.end("Worker process is running");
  });

  server.listen(port, () => {
    console.log(`Worker health server listening on port ${port}`);
  });

  return server;
}

async function startWorker() {
  const healthServer = startHealthServer();

  await connectDb(env.mongoUri);

  const worker = createDeploymentWorker();

  worker.on("ready", () => {
    console.log("Deployment worker is ready");
  });

  worker.on("completed", (job, result) => {
    console.log(`Job ${job.id} completed:`, result);
  });

  worker.on("failed", (job, error) => {
    console.error(`Job ${job?.id} failed:`, error.message);
  });

  const shutdown = async () => {
    console.log("Shutting down worker...");
    try {
      await worker.close();
    } catch (error) {
      console.error("Error while closing worker:", error.message);
    }

    healthServer.close(() => {
      process.exit(0);
    });
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

startWorker().catch((error) => {
  console.error("Failed to start worker:", error);
  process.exit(1);
});
