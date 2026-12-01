import pino from "pino";

const isProduction = process.env.NODE_ENV === "production";
const isTest = process.env.NODE_ENV === "test";
const isJest = process.env.JEST_WORKER_ID != null;

/** Credentials that must never reach the logs (request/response headers from pino-http). */
export const LOG_REDACT_PATHS = [
  "req.headers.authorization",
  "req.headers.cookie",
  'res.headers["set-cookie"]',
];

export const logger = pino({
  redact: { paths: LOG_REDACT_PATHS, censor: "[Redacted]" },
  level: isTest || isJest ? "silent" : isProduction ? "info" : "debug",
  ...(isProduction || isTest
    ? {}
    : {
        transport: {
          target: "pino-pretty",
          options: {
            colorize: true,
            ignore: "pid,hostname",
            translateTime: "SYS:HH:MM:ss",
          },
        },
      }),
});
