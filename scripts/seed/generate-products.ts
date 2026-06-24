interface GeneratedProduct {
  name: string;
  description: string;
  price: number;
  category: string;
  stock: number;
}

const CATEGORIES = [
  'Laptops',
  'Smartphones',
  'Tablets',
  'Headphones',
  'Cameras',
  'Monitors',
  'Keyboards',
  'Mice',
  'Speakers',
  'Accessories',
];

let _faker: any = null;

async function getFaker() {
  if (!_faker) {
    const mod = await (eval('import(\'@faker-js/faker\')') as Promise<any>);
    mod.faker.seed(42);
    _faker = mod.faker;
  }
  return _faker;
}

function randomPrice(): number {
  return Math.round((Math.random() * 1990 + 10) * 100) / 100;
}

function randomStock(): number {
  return Math.floor(Math.random() * 501);
}

export async function generateProducts(count: number = 5000): Promise<GeneratedProduct[]> {
  const faker = await getFaker();
  const products: GeneratedProduct[] = [];

  for (let i = 0; i < count; i++) {
    products.push({
      name: faker.commerce.productName(),
      description: faker.lorem.sentence(),
      price: randomPrice(),
      category: CATEGORIES[i % CATEGORIES.length],
      stock: randomStock(),
    });
  }

  return products;
}
