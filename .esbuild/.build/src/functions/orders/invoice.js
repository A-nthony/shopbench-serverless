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

// src/functions/orders/invoice.ts
var invoice_exports = {};
__export(invoice_exports, {
  handler: () => handler
});
module.exports = __toCommonJS(invoice_exports);
var import_pdfkit = __toESM(require("pdfkit"));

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

// src/functions/orders/invoice.ts
async function invoice(event) {
  const auth = requireAuth(event);
  const body = JSON.parse(event.body || "{}");
  const orderId = parseInt(body.orderId || "", 10);
  if (!orderId) {
    return notFound("orderId es requerido");
  }
  await getDb();
  const order = await Order_default.findByPk(orderId, {
    include: [{ model: OrderItem_default }]
  });
  if (!order) {
    return notFound("Pedido no encontrado");
  }
  if (order.user_id !== auth.userId) {
    return {
      statusCode: 403,
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ error: "No tienes acceso a este pedido" })
    };
  }
  const doc = new import_pdfkit.default({ margin: 50 });
  const chunks = [];
  doc.on("data", (chunk) => chunks.push(chunk));
  doc.on("end", () => {
  });
  doc.fontSize(20).text("SHOPBENCH", { align: "center" });
  doc.fontSize(14).text("Factura", { align: "center" });
  doc.moveDown();
  doc.fontSize(10).text(`Pedido #${order.id}`);
  doc.text(`Fecha: ${order.created_at}`);
  doc.text(`Cliente ID: ${order.user_id}`);
  doc.text(`Estado: ${order.status}`);
  doc.moveDown();
  doc.fontSize(12).text("Productos:", { underline: true });
  doc.moveDown(0.5);
  const items = order.Order_Items || order.order_items || [];
  for (const item of items) {
    doc.fontSize(10).text(
      `  x${item.quantity}  Producto #${item.product_id}  @ $${parseFloat(item.unit_price.toString()).toFixed(2)}  = $${(item.quantity * parseFloat(item.unit_price.toString())).toFixed(2)}`
    );
  }
  doc.moveDown();
  doc.fontSize(14).text(`Total: $${parseFloat(order.total.toString()).toFixed(2)}`, { align: "right" });
  doc.end();
  const pdfBuffer = Buffer.concat(chunks);
  return {
    statusCode: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="invoice-${order.id}.pdf"`,
      "Access-Control-Allow-Origin": "*"
    },
    body: pdfBuffer.toString("base64"),
    isBase64Encoded: true
  };
}
var handler = withErrorHandler(invoice);
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  handler
});
//# sourceMappingURL=invoice.js.map
