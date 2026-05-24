const { Queue } = require("bullmq");
const { connection } = require("../config/redis");

const DEPLOYMENT_QUEUE_NAME = "deployment-queue";

const deploymentQueue = new Queue(DEPLOYMENT_QUEUE_NAME, {
  connection
});

module.exports = {
  deploymentQueue,
  DEPLOYMENT_QUEUE_NAME
};
