/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.createTable('order_items', function(table) {
    // Primary key
    table.uuid('order_item_id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    
    // Foreign keys
    table.uuid('order_id').notNullable();
    table.foreign('order_id').references('order_id').inTable('orders').onDelete('CASCADE');
    
    table.uuid('menu_item_id').notNullable();
    table.foreign('menu_item_id').references('item_id').inTable('menu_items').onDelete('CASCADE');
    
    table.uuid('restaurant_id').notNullable();
    table.foreign('restaurant_id').references('restaurant_id').inTable('restaurants').onDelete('CASCADE');
    
    // Item details at time of order
    table.string('item_name', 255).notNullable();
    table.text('item_description');
    table.string('item_image_url', 500);
    table.decimal('item_price', 10, 2).notNullable();
    table.string('category_name', 100);
    
    // Order item details
    table.integer('quantity').notNullable().defaultTo(1);
    table.decimal('unit_price', 10, 2).notNullable();
    table.decimal('total_price', 10, 2).notNullable();
    
    // Customizations and modifications
    table.jsonb('customizations').defaultTo('[]');
    table.jsonb('modifications').defaultTo('[]');
    table.text('special_instructions');
    
    // Item status
    table.enum('status', [
      'ordered',
      'confirmed',
      'preparing',
      'ready',
      'served',
      'cancelled'
    ]).defaultTo('ordered');
    
    // Pricing adjustments
    table.decimal('discount_amount', 10, 2).defaultTo(0.00);
    table.decimal('tax_amount', 10, 2).defaultTo(0.00);
    
    // Kitchen notes
    table.text('kitchen_notes');
    table.timestamp('preparation_started_at');
    table.timestamp('ready_at');
    
    // Metadata
    table.jsonb('item_metadata').defaultTo('{}');
    
    // Timestamps
    table.timestamps(true, true);
    
    // Indexes
    table.index(['order_id']);
    table.index(['menu_item_id']);
    table.index(['restaurant_id']);
    table.index(['status']);
    table.index(['created_at']);
    
    // Composite indexes
    table.index(['order_id', 'status']);
    table.index(['restaurant_id', 'created_at']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.dropTable('order_items');
};
