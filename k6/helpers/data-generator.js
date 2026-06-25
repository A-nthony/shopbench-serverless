// Idéntico al monolito. El payload de pedido usa `product_id` (snake_case),
// que es el esquema que valida la Lambda orders-create.

export function randomOrderPayload(productIds) {
  const itemCount = Math.floor(Math.random() * 5) + 1;
  const items = [];
  const usedIds = new Set();

  for (let i = 0; i < itemCount; i++) {
    let productId;
    do {
      productId = productIds[Math.floor(Math.random() * productIds.length)];
    } while (usedIds.has(productId));
    usedIds.add(productId);

    items.push({
      product_id: productId,
      quantity: Math.floor(Math.random() * 3) + 1,
    });
  }

  return JSON.stringify({ items });
}

export function randomProductsCsv(count) {
  const categories = [
    'Laptops',
    'Smartphones',
    'Tablets',
    'Audio',
    'Accesorios',
    'Monitores',
    'Teclados',
    'Mouse',
    'Almacenamiento',
    'Impresión',
  ];

  let csv = 'name,description,price,category,stock\n';
  for (let i = 0; i < count; i++) {
    const category = categories[Math.floor(Math.random() * categories.length)];
    const price = (Math.random() * 1900 + 10).toFixed(2);
    const stock = Math.floor(Math.random() * 100) + 1;
    csv += `Producto-${i},Descripcion del producto ${i},${price},${category},${stock}\n`;
  }
  return csv;
}
