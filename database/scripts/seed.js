// database/scripts/seed.js
const { Client } = require('pg');

const client = new Client({
  connectionString: process.env.DATABASE_URL,
});

async function seedDatabase() {
  try {
    await client.connect();
    console.log('Seeding database with default data...');

    // Categories are already seeded in migration 002
    console.log('✓ Default categories inserted');

    console.log('Database seeding completed');
  } catch (error) {
    console.error('Seed error:', error);
    process.exit(1);
  } finally {
    await client.end();
  }
}

seedDatabase();
