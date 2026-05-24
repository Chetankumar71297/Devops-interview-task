const dotenv = require("dotenv");

dotenv.config();

module.exports = {
  port: Number(process.env.PORT || 5000),
  mongoUri: process.env.MONGO_URI,
  redisUrl: process.env.REDIS_URL || process.env.UPSTASH_REDIS_URL || "",
  redisHost: process.env.REDIS_HOST || "localhost",
  redisPort: Number(process.env.REDIS_PORT || 6379),
  redisUsername: process.env.REDIS_USERNAME || process.env.UPSTASH_REDIS_USERNAME || "",
  redisPassword: process.env.REDIS_PASSWORD || process.env.UPSTASH_REDIS_PASSWORD || "",
  redisTls: String(process.env.REDIS_TLS || "false").toLowerCase() === "true",
  upstashRedisRestUrl: process.env.UPSTASH_REDIS_REST_URL || "",
  upstashRedisRestToken: process.env.UPSTASH_REDIS_REST_TOKEN || "",
  awsRegion: process.env.AWS_REGION,
  awsAccessKeyId: process.env.AWS_ACCESS_KEY_ID,
  awsSecretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  awsEc2InstanceId: process.env.AWS_EC2_INSTANCE_ID,
  awsLambdaFunctionName: process.env.AWS_LAMBDA_FUNCTION_NAME,
  ec2PublicIp: process.env.EC2_PUBLIC_IP,
  mockAws: String(process.env.MOCK_AWS || "false").toLowerCase() === "true"
};
