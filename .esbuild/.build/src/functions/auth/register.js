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

// src/functions/auth/register.ts
var register_exports = {};
__export(register_exports, {
  handler: () => handler
});
module.exports = __toCommonJS(register_exports);
var import_bcrypt = __toESM(require("bcrypt"));
var import_joi = __toESM(require("joi"));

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

// src/lib/jwt.ts
var import_jsonwebtoken = __toESM(require("jsonwebtoken"));
var JWT_SECRET = process.env.JWT_SECRET || "shopbench_serverless_jwt_secret_dev_2026";
function signToken(payload) {
  return import_jsonwebtoken.default.sign(payload, JWT_SECRET, { expiresIn: "1h" });
}

// src/lib/response.ts
var headers = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Credentials": "true"
};
function created(body) {
  return {
    statusCode: 201,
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
      return serverError(error.message);
    }
  };
}

// src/lib/models/User.ts
var import_sequelize2 = require("sequelize");
var User = class extends import_sequelize2.Model {
};
User.init(
  {
    id: {
      type: import_sequelize2.DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true
    },
    email: {
      type: import_sequelize2.DataTypes.STRING(255),
      allowNull: false,
      unique: true
    },
    password_hash: {
      type: import_sequelize2.DataTypes.STRING(255),
      allowNull: false
    },
    role: {
      type: import_sequelize2.DataTypes.STRING(50),
      allowNull: false,
      defaultValue: "user"
    },
    created_at: {
      type: import_sequelize2.DataTypes.DATE,
      defaultValue: import_sequelize2.DataTypes.NOW
    }
  },
  {
    sequelize: getDb(),
    tableName: "users",
    timestamps: false
  }
);
var User_default = User;

// src/functions/auth/register.ts
var schema = import_joi.default.object({
  email: import_joi.default.string().email().required(),
  password: import_joi.default.string().min(6).max(100).required(),
  name: import_joi.default.string().optional()
});
async function register(event) {
  const body = JSON.parse(event.body || "{}");
  const { error, value } = schema.validate(body);
  if (error) {
    return badRequest(error.details[0].message);
  }
  await getDb();
  const existing = await User_default.findOne({ where: { email: value.email } });
  if (existing) {
    return badRequest("El email ya est\xE1 registrado");
  }
  const password_hash = await import_bcrypt.default.hash(value.password, parseInt(process.env.BCRYPT_ROUNDS || "10", 10));
  const user = await User_default.create({
    email: value.email,
    password_hash,
    role: "user"
  });
  const token = signToken({
    userId: user.id,
    email: user.email,
    role: user.role
  });
  return created({
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
      created_at: user.created_at
    },
    token
  });
}
var handler = withErrorHandler(register);
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  handler
});
//# sourceMappingURL=register.js.map
