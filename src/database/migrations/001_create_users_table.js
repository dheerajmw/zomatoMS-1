/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.createTable('users', function(table) {
    table.uuid('user_id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('email').unique().notNullable();
    table.string('phone').unique();
    table.string('password_hash').notNullable();
    table.string('first_name').notNullable();
    table.string('last_name').notNullable();
    table.enu('role', ['customer', 'restaurant_admin', 'delivery_partner', 'admin']).defaultTo('customer').notNullable();
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.timestamp('updated_at').defaultTo(knex.fn.now());
    table.boolean('is_active').defaultTo(true).notNullable();
    table.boolean('is_verified').defaultTo(false).notNullable();
    table.timestamp('last_login_at');
    table.string('profile_image_url');
    table.text('address');
    table.string('city');
    table.string('state');
    table.string('country');
    table.string('postal_code');
    table.decimal('latitude', 10, 8);
    table.decimal('longitude', 11, 8);
    
    // Indexes
    table.index(['email']);
    table.index(['phone']);
    table.index(['role']);
    table.index(['is_active']);
    table.index(['created_at']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.dropTableIfExists('users');
};
