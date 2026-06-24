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

// src/functions/orders/create.ts
var create_exports = {};
__export(create_exports, {
  handler: () => handler
});
module.exports = __toCommonJS(create_exports);
var import_joi = __toESM(require("joi"));
var import_sequelize6 = require("sequelize");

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

// src/lib/jwt.ts
var import_jsonwebtoken = __toESM(require("jsonwebtoken"));
var JWT_SECRET = process.env.JWT_SECRET || "shopbench_serverless_jwt_secret_dev_2026";
function verifyToken(token) {
  return import_jsonwebtoken.default.verify(token, JWT_SECRET);
}

// src/lib/auth-guard.ts
function requireAuth(event) {
  const authHeader = event.headers?.Authorization || event.headers?.authorization;
  if (!authHeader) {
    throw new Error("UNAUTHORIZED");
  }
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : authHeader;
  try {
    return verifyToken(token);
  } catch {
    throw new Error("UNAUTHORIZED");
  }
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

// src/lib/models/Product.ts
var import_sequelize3 = require("sequelize");
var Product = class extends import_sequelize3.Model {
};
Product.init(
  {
    id: {
      type: import_sequelize3.DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true
    },
    name: {
      type: import_sequelize3.DataTypes.STRING(255),
      allowNull: false
    },
    description: {
      type: import_sequelize3.DataTypes.TEXT,
      allowNull: true
    },
    price: {
      type: import_sequelize3.DataTypes.DECIMAL(10, 2),
      allowNull: false
    },
    category: {
      type: import_sequelize3.DataTypes.STRING(100),
      allowNull: false
    },
    stock: {
      type: import_sequelize3.DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0
    },
    created_at: {
      type: import_sequelize3.DataTypes.DATE,
      defaultValue: import_sequelize3.DataTypes.NOW
    }
  },
  {
    sequelize: getDb(),
    tableName: "products",
    timestamps: false
  }
);
var Product_default = Product;

// src/lib/models/Order.ts
var import_sequelize4 = require("sequelize");
var Order = class extends import_sequelize4.Model {
};
Order.init(
  {
    id: {
      type: import_sequelize4.DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true
    },
    user_id: {
      type: import_sequelize4.DataTypes.INTEGER,
      allowNull: false
    },
    total: {
      type: import_sequelize4.DataTypes.DECIMAL(12, 2),
      allowNull: false
    },
    status: {
      type: import_sequelize4.DataTypes.STRING(50),
      allowNull: false,
      defaultValue: "pending"
    },
    created_at: {
      type: import_sequelize4.DataTypes.DATE,
      defaultValue: import_sequelize4.DataTypes.NOW
    }
  },
  {
    sequelize: getDb(),
    tableName: "orders",
    timestamps: false
  }
);
var Order_default = Order;

// src/lib/models/OrderItem.ts
var import_sequelize5 = require("sequelize");
var OrderItem = class extends import_sequelize5.Model {
};
OrderItem.init(
  {
    id: {
      type: import_sequelize5.DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true
    },
    order_id: {
      type: import_sequelize5.DataTypes.INTEGER,
      allowNull: false
    },
    product_id: {
      type: import_sequelize5.DataTypes.INTEGER,
      allowNull: false
    },
    quantity: {
      type: import_sequelize5.DataTypes.INTEGER,
      allowNull: false
    },
    unit_price: {
      type: import_sequelize5.DataTypes.DECIMAL(10, 2),
      allowNull: false
    }
  },
  {
    sequelize: getDb(),
    tableName: "order_items",
    timestamps: false
  }
);
var OrderItem_default = OrderItem;

// src/lib/models/index.ts
User_default.hasMany(Order_default, { foreignKey: "user_id" });
Order_default.belongsTo(User_default, { foreignKey: "user_id" });
Product_default.hasMany(OrderItem_default, { foreignKey: "product_id" });
OrderItem_default.belongsTo(Product_default, { foreignKey: "product_id" });
Order_default.hasMany(OrderItem_default, { foreignKey: "order_id" });
OrderItem_default.belongsTo(Order_default, { foreignKey: "order_id" });

// src/functions/orders/create.ts
var itemSchema = import_joi.default.object({
  product_id: import_joi.default.number().integer().positive().required(),
  quantity: import_joi.default.number().integer().min(1).max(100).required()
});
var schema = import_joi.default.object({
  items: import_joi.default.array().items(itemSchema).min(1).required()
});
async function create(event) {
  const auth = requireAuth(event);
  const body = JSON.parse(event.body || "{}");
  const { error, value } = schema.validate(body);
  if (error) {
    return badRequest(error.details[0].message);
  }
  const sequelize2 = getDb();
  const result = await sequelize2.transaction(async (t) => {
    let total = 0;
    const orderItems = [];
    for (const item of value.items) {
      const product = await Product_default.findByPk(item.product_id, {
        transaction: t
      });
      if (!product) {
        throw Object.assign(new Error(`Producto ${item.product_id} no encontrado`), { statusCode: 404 });
      }
      if (product.stock < item.quantity) {
        throw Object.assign(new Error(`Stock insuficiente para ${product.name}: disponible ${product.stock}, solicitado ${item.quantity}`), { statusCode: 400 });
      }
      await Product_default.update(
        { stock: (0, import_sequelize6.literal)(`stock - ${item.quantity}`) },
        { where: { id: item.product_id, stock: { [import_sequelize6.Op.gte]: item.quantity } }, transaction: t }
      );
      const lineTotal = parseFloat(product.price.toString()) * item.quantity;
      total += lineTotal;
      orderItems.push({
        product_id: item.product_id,
        quantity: item.quantity,
        unit_price: product.price
      });
    }
    const order = await Order_default.create(
      { user_id: auth.userId, total },
      { transaction: t }
    );
    const itemsWithOrderId = orderItems.map((oi) => ({
      ...oi,
      order_id: order.id
    }));
    await OrderItem_default.bulkCreate(itemsWithOrderId, { transaction: t });
    try {
      const redis = await getRedis();
      await redis.del("reports:*").catch(() => {
      });
    } catch {
    }
    return {
      order: { ...order.toJSON(), items: itemsWithOrderId }
    };
  });
  return created(result);
}
var handler = withErrorHandler(create);
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  handler
});
//# sourceMappingURL=create.js.map
