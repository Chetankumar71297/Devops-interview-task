const mongoose = require("mongoose");

const deploymentSchema = new mongoose.Schema(
  {
    clientName: {
      type: String,
      required: true,
      trim: true
    },
    domain: {
      type: String,
      required: true,
      trim: true
    },
    image: {
      type: String,
      required: true,
      trim: true
    },
    status: {
      type: String,
      enum: ["Pending", "Deploying", "Completed", "Failed"],
      default: "Pending"
    },
    containerPort: {
      type: Number,
      required: true
    },
    deploymentUrl: {
      type: String,
      default: ""
    },
    logs: {
      type: [String],
      default: []
    },
    errorMessage: {
      type: String,
      default: ""
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("Deployment", deploymentSchema);
