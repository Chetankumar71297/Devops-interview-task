const env = require("./src/config/env");
const { connectDb } = require("./src/config/db");
const { createDeploymentWorker } = require("./src/workers/deploymentWorker");

async function startWorker() {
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
}

startWorker().catch((error) => {
  console.error("Failed to start worker:", error);
  process.exit(1);
});
