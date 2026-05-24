const {
  SSMClient,
  SendCommandCommand,
  GetCommandInvocationCommand
} = require("@aws-sdk/client-ssm");
const { LambdaClient, InvokeCommand } = require("@aws-sdk/client-lambda");
const env = require("../config/env");

const sharedAwsConfig = {
  region: env.awsRegion,
  credentials: env.awsAccessKeyId && env.awsSecretAccessKey
    ? {
        accessKeyId: env.awsAccessKeyId,
        secretAccessKey: env.awsSecretAccessKey
      }
    : undefined
};

const ssmClient = new SSMClient(sharedAwsConfig);
const lambdaClient = new LambdaClient(sharedAwsConfig);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForCommand(commandId, instanceId, maxRetries = 20) {
  for (let index = 0; index < maxRetries; index += 1) {
    let commandResult;

    try {
      commandResult = await ssmClient.send(
        new GetCommandInvocationCommand({
          CommandId: commandId,
          InstanceId: instanceId
        })
      );
    } catch (error) {
      const maybeNotReady =
        error?.name === "InvocationDoesNotExist" ||
        String(error?.message || "").includes("InvocationDoesNotExist");

      if (maybeNotReady) {
        await sleep(2000);
        continue;
      }

      throw error;
    }

    if (["Success", "Cancelled", "TimedOut", "Failed"].includes(commandResult.Status)) {
      return commandResult;
    }

    await sleep(3000);
  }

  throw new Error("SSM command timed out while waiting for completion");
}

function validateAwsConfig() {
  if (env.mockAws) {
    return;
  }

  const required = [
    "AWS_REGION",
    "AWS_EC2_INSTANCE_ID",
    "AWS_LAMBDA_FUNCTION_NAME",
    "EC2_PUBLIC_IP"
  ];

  const missing = required.filter((key) => !process.env[key]);

  if (missing.length > 0) {
    throw new Error(`Missing required AWS env vars: ${missing.join(", ")}`);
  }
}

async function runDeploymentCommands({ deploymentId, image, containerPort }) {
  validateAwsConfig();

  const commands = [
    `docker pull ${image}`,
    `docker rm -f client-container-${deploymentId} || true`,
    `docker run -d --name client-container-${deploymentId} -p ${containerPort}:80 ${image}`
  ];

  if (env.mockAws) {
    await sleep(2000);
    return {
      commandId: "mock-command-id",
      status: "Success",
      output: `Mock deployment completed for ${deploymentId}`
    };
  }

  const sendCommandResult = await ssmClient.send(
    new SendCommandCommand({
      InstanceIds: [env.awsEc2InstanceId],
      DocumentName: "AWS-RunShellScript",
      Parameters: {
        commands
      }
    })
  );

  const commandId = sendCommandResult.Command?.CommandId;
  if (!commandId) {
    throw new Error("Failed to get SSM command ID");
  }

  const statusResult = await waitForCommand(commandId, env.awsEc2InstanceId);

  if (statusResult.Status !== "Success") {
    throw new Error(
      statusResult.StandardErrorContent ||
        `SSM command failed with status ${statusResult.Status}`
    );
  }

  return {
    commandId,
    status: statusResult.Status,
    output: statusResult.StandardOutputContent || ""
  };
}

async function invokePostDeployLambda(payload) {
  if (env.mockAws) {
    await sleep(1000);
    return { statusCode: 200, body: "mock-lambda-invoked" };
  }

  const command = new InvokeCommand({
    FunctionName: env.awsLambdaFunctionName,
    InvocationType: "RequestResponse",
    Payload: Buffer.from(JSON.stringify(payload))
  });

  const result = await lambdaClient.send(command);
  const payloadText = result.Payload
    ? Buffer.from(result.Payload).toString("utf-8")
    : "";

  if (result.FunctionError) {
    throw new Error(
      `Lambda function error (${result.FunctionError}): ${payloadText || "No payload"}`
    );
  }

  return {
    statusCode: result.StatusCode,
    body: payloadText
  };
}

module.exports = {
  runDeploymentCommands,
  invokePostDeployLambda,
  sleep
};
