/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.createTable('menu_categories', function(table) {
    // Primary key
    table.uuid('category_id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    
    // Foreign key to restaurants table
    table.uuid('restaurant_id').notNullable();
    table.foreign('restaurant_id').references('restaurant_id').inTable('restaurants').onDelete('CASCADE');
    
    // Category information
    table.string('name', 100).notNullable();
    table.text('description');
    table.string('image_url', 500);
    
    // Display settings
    table.integer('display_order').defaultTo(0);
    table.boolean('is_active').defaultTo(true);
    table.boolean('is_featured').defaultTo(false);
    
    // AI-generated content
    table.text('ai_description');
    table.boolean('ai_content_generated').defaultTo(false);
    
    // Timestamps
    table.timestamps(true, true);
    
    // Indexes
    table.index(['restaurant_id']);
    table.index(['restaurant_id', 'display_order']);
    table.index(['restaurant_id', 'is_active']);
    
    // Unique constraint: category name per restaurant
    table.unique(['restaurant_id', 'name']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.dropTable('menu_categories');
};
