const { Worker } = require("bullmq");
const Deployment = require("../models/Deployment");
const { DEPLOYMENT_QUEUE_NAME } = require("../queues/deploymentQueue");
const { connection } = require("../config/redis");
const env = require("../config/env");
const {
  runDeploymentCommands,
  invokePostDeployLambda,
  sleep
} = require("../services/awsService");

async function appendLog(deploymentId, message) {
  await Deployment.findByIdAndUpdate(deploymentId, {
    $push: { logs: message }
  });
}

function getReadableError(error) {
  if (error instanceof Error) {
    return error.message || error.name || "Unknown deployment error";
  }

  if (typeof error === "string") {
    return error;
  }

  try {
    return JSON.stringify(error);
  } catch (_jsonError) {
    return "Unknown deployment error";
  }
}

async function processDeploymentJob(job) {
  const { deploymentId, domain, image, containerPort } = job.data;
  const deploymentUrl = `http://${env.ec2PublicIp || "localhost"}:${containerPort}`;
  let dockerStepCompleted = false;

  await Deployment.findByIdAndUpdate(deploymentId, {
    status: "Deploying",
    errorMessage: "",
    $push: { logs: "Worker picked deployment job" }
  });

  try {
    await appendLog(deploymentId, "Running docker deployment via AWS SSM");

    const ssmResult = await runDeploymentCommands({
      deploymentId,
      image,
      containerPort
    });

    dockerStepCompleted = true;

    await appendLog(deploymentId, `SSM status: ${ssmResult.status}`);
    await appendLog(deploymentId, `Container endpoint prepared at ${deploymentUrl}`);

    await sleep(5000);

    await appendLog(deploymentId, "Invoking post-deployment Lambda");

    await invokePostDeployLambda({
      deploymentId,
      domain,
      containerPort
    });

    await Deployment.findByIdAndUpdate(deploymentId, {
      status: "Completed",
      deploymentUrl,
      $push: { logs: `Deployment completed at ${deploymentUrl}` }
    });

    return { deploymentId, status: "Completed", deploymentUrl };
  } catch (error) {
    const message = getReadableError(error);
    const failureUpdate = {
      status: "Failed",
      errorMessage: message,
      $push: { logs: `Deployment failed: ${message}` }
    };

    if (dockerStepCompleted) {
      failureUpdate.deploymentUrl = deploymentUrl;
      failureUpdate.$push.logs =
        `Docker deployment succeeded at ${deploymentUrl}, but post-deploy steps failed: ${message}`;
    }

    await Deployment.findByIdAndUpdate(deploymentId, failureUpdate);

    throw error;
  }
}

function createDeploymentWorker() {
  return new Worker(DEPLOYMENT_QUEUE_NAME, processDeploymentJob, {
    connection
  });
}

module.exports = {
  createDeploymentWorker
};
