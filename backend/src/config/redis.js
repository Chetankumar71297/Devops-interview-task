const IORedis = require("ioredis");
const env = require("./env");

const commonOptions = {
  maxRetriesPerRequest: null
};

if (env.upstashRedisRestUrl && !env.redisUrl) {
  console.warn(
    "UPSTASH_REDIS_REST_URL is set, but BullMQ needs a Redis TCP URL. " +
      "Set REDIS_URL or UPSTASH_REDIS_URL from Upstash Redis details."
  );
}

const connection = env.redisUrl
  ? new IORedis(env.redisUrl, {
      ...commonOptions,
      tls: env.redisTls ? {} : undefined
    })
  : new IORedis({
      host: env.redisHost,
      port: env.redisPort,
      username: env.redisUsername || undefined,
      password: env.redisPassword || undefined,
      tls: env.redisTls ? {} : undefined,
      ...commonOptions
    });

module.exports = { connection };
