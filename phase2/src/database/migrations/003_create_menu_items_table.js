/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.createTable('menu_items', function(table) {
    // Primary key
    table.uuid('item_id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    
    // Foreign keys
    table.uuid('restaurant_id').notNullable();
    table.foreign('restaurant_id').references('restaurant_id').inTable('restaurants').onDelete('CASCADE');
    
    table.uuid('category_id').notNullable();
    table.foreign('category_id').references('category_id').inTable('menu_categories').onDelete('CASCADE');
    
    // Item information
    table.string('name', 255).notNullable();
    table.text('description');
    table.string('image_url', 500);
    
    // Pricing
    table.decimal('price', 10, 2).notNullable();
    table.decimal('original_price', 10, 2); // For discounts
    table.decimal('discount_percentage', 5, 2).defaultTo(0.00);
    
    // Inventory and availability
    table.boolean('is_available').defaultTo(true);
    table.boolean('is_featured').defaultTo(false);
    table.boolean('is_vegetarian').defaultTo(false);
    table.boolean('is_vegan').defaultTo(false);
    table.boolean('is_gluten_free').defaultTo(false);
    table.boolean('is_spicy').defaultTo(false);
    
    // Preparation and serving
    table.string('prep_time', 50); // e.g., "15-20 mins"
    table.string('serving_size', 100);
    table.integer('calories');
    table.jsonb('allergens').defaultTo('[]');
    table.jsonb('dietary_info').defaultTo('{}');
    
    // Display settings
    table.integer('display_order').defaultTo(0);
    table.string('customization_options', 2000); // JSON string for customization options
    
    // Performance metrics
    table.integer('order_count').defaultTo(0);
    table.decimal('avg_rating', 3, 2).defaultTo(0.00);
    table.integer('review_count').defaultTo(0);
    
    // AI-generated content
    table.text('ai_description');
    table.text('ai_tags');
    table.boolean('ai_content_generated').defaultTo(false);
    
    // Timestamps
    table.timestamps(true, true);
    
    // Soft delete
    table.timestamp('deleted_at').nullable();
    
    // Indexes
    table.index(['restaurant_id']);
    table.index(['category_id']);
    table.index(['restaurant_id', 'is_available']);
    table.index(['restaurant_id', 'is_featured']);
    table.index(['restaurant_id', 'price']);
    table.index(['is_vegetarian', 'is_vegan', 'is_gluten_free']);
    table.index(['order_count']);
    table.index(['avg_rating']);
    
    // Unique constraint: item name per restaurant
    table.unique(['restaurant_id', 'name']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.dropTable('menu_items');
};
