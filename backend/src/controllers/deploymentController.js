const Deployment = require("../models/Deployment");
const { deploymentQueue } = require("../queues/deploymentQueue");

async function getNextPort() {
  const latestDeployment = await Deployment.findOne({}, { containerPort: 1 })
    .sort({ containerPort: -1 })
    .lean();

  if (!latestDeployment || !latestDeployment.containerPort) {
    return 3001;
  }

  return latestDeployment.containerPort + 1;
}

function validateDeploymentBody(body) {
  const { clientName, image, domain } = body;

  if (!clientName || !image || !domain) {
    return "clientName, image and domain are required";
  }

  return "";
}

async function createDeployment(req, res) {
  try {
    const validationError = validateDeploymentBody(req.body);
    if (validationError) {
      return res.status(400).json({ success: false, message: validationError });
    }

    const { clientName, image, domain } = req.body;
    const containerPort = await getNextPort();

    const deployment = await Deployment.create({
      clientName,
      image,
      domain,
      status: "Pending",
      containerPort,
      logs: ["Deployment request received"]
    });

    await deploymentQueue.add(
      "deploy-container",
      {
        deploymentId: deployment._id.toString(),
        clientName,
        image,
        domain,
        containerPort
      },
      {
        attempts: 3,
        backoff: {
          type: "exponential",
          delay: 5000
        }
      }
    );

    return res.status(201).json({
      success: true,
      deploymentId: deployment._id.toString()
    });
  } catch (error) {
    console.error("Failed to create deployment:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to create deployment"
    });
  }
}

async function getDeploymentStatus(req, res) {
  try {
    const deployment = await Deployment.findById(req.params.id).lean();

    if (!deployment) {
      return res.status(404).json({
        success: false,
        message: "Deployment not found"
      });
    }

    return res.json({
      success: true,
      deployment
    });
  } catch (error) {
    console.error("Failed to fetch status:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch deployment status"
    });
  }
}

module.exports = {
  createDeployment,
  getDeploymentStatus
};
