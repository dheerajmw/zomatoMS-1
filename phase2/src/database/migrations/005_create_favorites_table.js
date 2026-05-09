/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.createTable('favorites', function(table) {
    // Primary key
    table.uuid('favorite_id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    
    // Foreign keys
    table.uuid('user_id').notNullable();
    table.foreign('user_id').references('user_id').inTable('users').onDelete('CASCADE');
    
    table.uuid('restaurant_id').notNullable();
    table.foreign('restaurant_id').references('restaurant_id').inTable('restaurants').onDelete('CASCADE');
    
    // Timestamps
    table.timestamps(true, true);
    
    // Indexes
    table.index(['user_id']);
    table.index(['restaurant_id']);
    
    // Unique constraint: one favorite per user per restaurant
    table.unique(['user_id', 'restaurant_id']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.dropTable('favorites');
};
