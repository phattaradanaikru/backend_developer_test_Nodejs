'use strict';

const bcrypt = require('bcryptjs');

module.exports = {
  async up(queryInterface) {
    const now = new Date();
    const salt = await bcrypt.genSalt(10);

    await queryInterface.bulkInsert('users', [
      {
        name: 'Admin User',
        email: 'admin@example.com',
        password: await bcrypt.hash('Admin1234', salt),
        role: 'admin',
        is_active: true,
        refresh_token: null,
        created_at: now,
        updated_at: now,
      },
      {
        name: 'Regular User',
        email: 'user@example.com',
        password: await bcrypt.hash('User1234', salt),
        role: 'user',
        is_active: true,
        refresh_token: null,
        created_at: now,
        updated_at: now,
      },
    ]);
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('users', {
      email: ['admin@example.com', 'user@example.com'],
    });
  },
};
