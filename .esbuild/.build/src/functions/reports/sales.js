var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/functions/reports/sales.ts
var sales_exports = {};
__export(sales_exports, {
  handler: () => handler
});
module.exports = __toCommonJS(sales_exports);
var import_sequelize2 = require("sequelize");

// src/lib/db.ts
var import_sequelize = require("sequelize");
var sequelize = null;
function getDb() {
  if (sequelize) {
    return sequelize;
  }
  sequelize = new import_sequelize.Sequelize(
    process.env.DB_NAME || "shopbench",
    process.env.DB_USER || "shopbench_admin",
    process.env.DB_PASSWORD || "shopbench_local_pass",
    {
      host: process.env.DB_HOST || "localhost",
      port: parseInt(process.env.DB_PORT || "5432", 10),
      dialect: "postgres",
      logging: process.env.NODE_ENV === "development" ? console.log : false,
      pool: {
        min: parseInt(process.env.DB_POOL_MIN || "2", 10),
        max: parseInt(process.env.DB_POOL_MAX || "10", 10),
        acquire: 3e4,
        idle: 1e4
      }
    }
  );
  return sequelize;
}

// src/lib/redis.ts
var import_redis = require("redis");
var client = null;
async function getRedis() {
  if (client?.isOpen) {
    return client;
  }
  client = (0, import_redis.createClient)({
    url: `redis://${process.env.REDIS_HOST || "localhost"}:${process.env.REDIS_PORT || "6379"}`
  });
  client.on("error", (err) => console.error("Redis Client Error", err));
  await client.connect();
  return client;
}

// src/lib/response.ts
var headers = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Credentials": "true"
};
function ok(body) {
  return {
    statusCode: 200,
    headers,
    body: JSON.stringify(body)
  };
}
function badRequest(message) {
  return {
    statusCode: 400,
    headers,
    body: JSON.stringify({ error: message })
  };
}
function unauthorized() {
  return {
    statusCode: 401,
    headers,
    body: JSON.stringify({ error: "No autorizado" })
  };
}
function notFound(message = "Recurso no encontrado") {
  return {
    statusCode: 404,
    headers,
    body: JSON.stringify({ error: message })
  };
}
function serverError(error) {
  return {
    statusCode: 500,
    headers,
    body: JSON.stringify({ error: error || "Error interno del servidor" })
  };
}

// src/lib/logger.ts
var import_winston = __toESM(require("winston"));
var logger = import_winston.default.createLogger({
  level: process.env.LOG_LEVEL || "info",
  format: import_winston.default.format.json(),
  defaultMeta: { service: "shopbench-serverless" },
  transports: [
    new import_winston.default.transports.Console({
      format: import_winston.default.format.combine(
        import_winston.default.format.timestamp(),
        import_winston.default.format.json()
      )
    })
  ]
});
var logger_default = logger;

// src/lib/error-handler.ts
function withErrorHandler(handler2) {
  return async (event, context) => {
    try {
      return await handler2(event, context);
    } catch (error) {
      logger_default.error("Handler error", {
        error: error.message,
        path: event.path,
        method: event.httpMethod,
        requestId: context.awsRequestId
      });
      if (error.message === "UNAUTHORIZED") {
        return unauthorized();
      }
      if (error.message === "NOT_FOUND") {
        return notFound();
      }
      if (error.name === "ValidationError" || error.message?.includes("validation")) {
        return badRequest(error.message);
      }
      if (error.statusCode === 400) {
        return badRequest(error.message);
      }
      if (error.statusCode === 404) {
        return notFound(error.message);
      }
      return serverError(error.message);
    }
  };
}

// src/functions/reports/sales.ts
async function sales(event) {
  const query = event.queryStringParameters || {};
  const startDate = query.startDate;
  const endDate = query.endDate;
  if (!startDate || !endDate) {
    return badRequest("startDate y endDate son requeridos (YYYY-MM-DD)");
  }
  await getDb();
  const redis = await getRedis();
  const cacheKey = `reports:sales:${startDate}:${endDate}`;
  const cached = await redis.get(cacheKey);
  if (cached) {
    return ok(JSON.parse(cached));
  }
  const sequelize2 = getDb();
  const rows = await sequelize2.query(
    `SELECT DATE(created_at) as day, COUNT(*) as orders, SUM(total) as revenue
     FROM orders
     WHERE DATE(created_at) >= :startDate AND DATE(created_at) <= :endDate
     GROUP BY DATE(created_at)
     ORDER BY day ASC`,
    {
      replacements: { startDate, endDate },
      type: import_sequelize2.QueryTypes.SELECT
    }
  );
  const result = { sales: rows, startDate, endDate };
  await redis.set(cacheKey, JSON.stringify(result), { EX: parseInt(process.env.REDIS_TTL_REPORTS || "600", 10) });
  return ok(result);
}
var handler = withErrorHandler(sales);
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  handler
});
//# sourceMappingURL=sales.js.map
