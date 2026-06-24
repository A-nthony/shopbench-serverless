interface OrderWithItems {
  order: {
    user_id: string;
    total: number;
    status: 'pending' | 'completed' | 'cancelled';
    created_at: Date;
  };
  items: {
    product_id: string;
    quantity: number;
    unit_price: number;
  }[];
}

const ORDER_STATUSES: Array<'pending' | 'completed' | 'cancelled'> = ['pending', 'completed', 'cancelled'];

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomDate(start: Date, end: Date): Date {
  return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
}

export function generateOrders(
  userIds: string[],
  products: { id: string; price: number }[],
  count: number = 10000
): OrderWithItems[] {
  const result: OrderWithItems[] = [];
  const startDate = new Date('2024-01-01');
  const endDate = new Date('2024-12-31');

  for (let i = 0; i < count; i++) {
    const userId = userIds[randomInt(0, userIds.length - 1)];
    const itemCount = randomInt(1, 5);
    const status = ORDER_STATUSES[randomInt(0, 2)];
    let total = 0;
    const items: OrderWithItems['items'] = [];

    for (let j = 0; j < itemCount; j++) {
      const product = products[randomInt(0, products.length - 1)];
      const quantity = randomInt(1, 3);
      const unitPrice = Number(product.price);
      const subtotal = quantity * unitPrice;
      total += subtotal;

      items.push({
        product_id: product.id,
        quantity,
        unit_price: unitPrice,
      });
    }

    result.push({
      order: {
        user_id: userId,
        total,
        status,
        created_at: randomDate(startDate, endDate),
      },
      items,
    });
  }

  return result;
}
