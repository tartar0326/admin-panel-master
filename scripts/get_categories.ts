import { db } from '../drizzle/db';
import { categories } from '../drizzle/schemas/schema';

async function main() {
  try {
    const allCategories = await db.select().from(categories);
    console.log(JSON.stringify(allCategories, null, 2));
    process.exit(0);
  } catch(e) {
    console.error(e);
    process.exit(1);
  }
}

main();
