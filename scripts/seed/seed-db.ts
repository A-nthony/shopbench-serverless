// Seed de datos para RDS (Fase 9). Replica el dataset del monolito:
// 1,000 usuarios, 5,000 productos, 10,000 pedidos con faker.seed(42).
// Conecta vía DB_HOST/DB_* del entorno (para el seed se usa RDS directo, no el proxy).
import { getDb } from '../../src/lib/db';
import { User, Product, Order, OrderItem } from '../../src/lib/models';
import { generateUsers } from './generate-users';
import { generateProducts } from './generate-products';
import { generateOrders } from './generate-orders';

const sequelize = getDb();

function chunk<T>(array: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
}

async function runSeed(label: string, fn: () => Promise<void>): Promise<void> {
  const start = Date.now();
  console.log(`\n=== Seeding ${label} ===`);
  try {
    await fn();
    const elapsed = ((Date.now() - start) / 1000).toFixed(1);
    console.log(`=== ${label} completed in ${elapsed}s ===`);
  } catch (err) {
    const elapsed = ((Date.now() - start) / 1000).toFixed(1);
    console.error(`=== ${label} FAILED after ${elapsed}s ===`);
    throw err;
  }
}

async function seedUsers(): Promise<void> {
  const users = await generateUsers(1000);
  for (const batch of chunk(users, 100)) {
    await User.bulkCreate(batch as any, { ignoreDuplicates: true });
  }
  const count = await User.count();
  console.log(`  Total users: ${count}`);
}

async function seedProducts(): Promise<void> {
  const products = await generateProducts(5000);
  for (const batch of chunk(products, 500)) {
    await Product.bulkCreate(batch as any, { ignoreDuplicates: true });
  }
  const count = await Product.count();
  console.log(`  Total products: ${count}`);
}

async function seedOrders(): Promise<void> {
  const users = await User.findAll({ attributes: ['id'] });
  const userIds = users.map((u) => String(u.id));
  const products = await Product.findAll({ attributes: ['id', 'price'] });
  const productList = products.map((p) => ({ id: String(p.id), price: Number(p.price) }));
  const BATCH_SIZE = 200;

  let totalOrders = 0;
  while (totalOrders < 10000) {
    const remaining = 10000 - totalOrders;
    const batchSize = Math.min(BATCH_SIZE, remaining);
    const orderData = generateOrders(userIds, productList, batchSize);

    const t = await sequelize.transaction();
    try {
      const createdOrders = await Order.bulkCreate(
        orderData.map((od) => ({
          user_id: Number(od.order.user_id),
          total: od.order.total,
          status: od.order.status,
          created_at: od.order.created_at,
        })) as any,
        { transaction: t }
      );
      const itemsToInsert = createdOrders.flatMap((co, idx) =>
        orderData[idx].items.map((item) => ({
          order_id: co.id,
          product_id: Number(item.product_id),
          quantity: item.quantity,
          unit_price: item.unit_price,
        }))
      );
      if (itemsToInsert.length > 0) {
        await OrderItem.bulkCreate(itemsToInsert as any, { transaction: t });
      }
      await t.commit();
      totalOrders += orderData.length;
      process.stdout.write(`\r  Orders: ${totalOrders}/10000`);
    } catch (err) {
      await t.rollback();
      throw err;
    }
  }

  const orderCount = await Order.count();
  const itemCount = await OrderItem.count();
  console.log(`\n  Total: ${orderCount} orders, ${itemCount} items`);
}

async function truncateAll(): Promise<void> {
  // Limpia datos previos (incluye los del smoke test) para un dataset reproducible.
  console.log('\n=== Truncando tablas (reinicio limpio) ===');
  await sequelize.query(
    'TRUNCATE TABLE order_items, orders, products, users RESTART IDENTITY CASCADE'
  );
}

async function main() {
  const totalStart = Date.now();
  await sequelize.authenticate();
  console.log('Database connected\n');

  await truncateAll();
  await runSeed('users', seedUsers);
  await runSeed('products', seedProducts);
  await runSeed('orders', seedOrders);

  const totalElapsed = ((Date.now() - totalStart) / 1000).toFixed(1);
  console.log(`\n=== All seeds completed in ${totalElapsed}s ===`);
  await sequelize.close();
}

main().catch((err) => {
  console.error('\nSeed orchestration failed:', err);
  process.exit(1);
});
