import type { Faker } from '@faker-js/faker';

interface GeneratedUser {
  email: string;
  password_hash: string;
  role: 'user' | 'admin';
}

const PASSWORD_HASH = '$2b$10$ULKojEnFjrF6zd/L8oGdg.NZTORY.zMp7RYtL0wZXOhJmGFkwx63C';

let _faker: Faker | null = null;

async function getFaker(): Promise<Faker> {
  if (!_faker) {
    const mod = await (eval('import(\'@faker-js/faker\')') as Promise<typeof import('@faker-js/faker')>);
    mod.faker.seed(42);
    _faker = mod.faker;
  }
  return _faker;
}

export async function generateUsers(count: number = 1000): Promise<GeneratedUser[]> {
  const faker = await getFaker();
  const users: GeneratedUser[] = [];
  const emails = new Set<string>();

  for (let i = 0; i < count; i++) {
    let email: string;
    do {
      email = faker.internet.email().toLowerCase();
    } while (emails.has(email));
    emails.add(email);

    const role: 'user' | 'admin' = Math.random() < 0.05 ? 'admin' : 'user';

    users.push({
      email,
      password_hash: PASSWORD_HASH,
      role,
    });
  }

  return users;
}
