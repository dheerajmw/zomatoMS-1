/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.createTable('order_status_timeline', function(table) {
    // Primary key
    table.uuid('timeline_id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    
    // Foreign key
    table.uuid('order_id').notNullable();
    table.foreign('order_id').references('order_id').inTable('orders').onDelete('CASCADE');
    
    // Status change details
    table.enum('from_status', [
      'pending',
      'confirmed',
      'preparing',
      'ready_for_pickup',
      'out_for_delivery',
      'delivered',
      'cancelled',
      'refunded'
    ]);
    
    table.enum('to_status', [
      'pending',
      'confirmed',
      'preparing',
      'ready_for_pickup',
      'out_for_delivery',
      'delivered',
      'cancelled',
      'refunded'
    ]).notNullable();
    
    // Change information
    table.string('changed_by', 50); // customer, restaurant, delivery_partner, system
    table.uuid('changed_by_id'); // Reference to user, restaurant, or delivery partner
    table.text('notes');
    
    // Location information (for delivery status changes)
    table.decimal('latitude', 10, 8);
    table.decimal('longitude', 11, 8);
    table.string('location_description', 255);
    
    // Metadata
    table.jsonb('status_metadata').defaultTo('{}');
    
    // Timestamp
    table.timestamp('created_at').defaultTo(knex.fn.now());
    
    // Indexes
    table.index(['order_id']);
    table.index(['to_status']);
    table.index(['created_at']);
    table.index(['changed_by']);
    
    // Composite indexes
    table.index(['order_id', 'created_at']);
    table.index(['order_id', 'to_status']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.dropTable('order_status_timeline');
};
