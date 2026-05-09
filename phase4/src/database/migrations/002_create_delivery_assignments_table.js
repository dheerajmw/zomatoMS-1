/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.createTable('delivery_assignments', function(table) {
    // Primary key
    table.uuid('assignment_id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    
    // Foreign keys
    table.uuid('order_id').notNullable();
    table.foreign('order_id').references('order_id').inTable('orders').onDelete('CASCADE');
    
    table.uuid('partner_id').notNullable();
    table.foreign('partner_id').references('partner_id').inTable('delivery_partners').onDelete('CASCADE');
    
    table.uuid('restaurant_id').notNullable();
    table.foreign('restaurant_id').references('restaurant_id').inTable('restaurants').onDelete('CASCADE');
    
    // Assignment details
    table.enum('status', [
      'assigned',
      'accepted',
      'en_route_to_restaurant',
      'at_restaurant',
      'picked_up',
      'en_route_to_customer',
      'at_customer',
      'delivered',
      'failed',
      'cancelled'
    ]).defaultTo('assigned');
    
    // Assignment timing
    table.timestamp('assigned_at').defaultTo(knex.fn.now());
    table.timestamp('accepted_at');
    table.timestamp('en_route_to_restaurant_at');
    table.timestamp('at_restaurant_at');
    table.timestamp('picked_up_at');
    table.timestamp('en_route_to_customer_at');
    table.timestamp('at_customer_at');
    table.timestamp('delivered_at');
    table.timestamp('failed_at');
    table.timestamp('cancelled_at');
    
    // Location tracking
    table.decimal('pickup_latitude', 10, 8);
    table.decimal('pickup_longitude', 11, 8);
    table.decimal('delivery_latitude', 10, 8);
    table.decimal('delivery_longitude', 11, 8);
    table.decimal('current_latitude', 10, 8);
    table.decimal('current_longitude', 11, 8);
    table.timestamp('location_updated_at');
    
    // Route information
    table.jsonb('route_coordinates').defaultTo('[]');
    table.decimal('total_distance_km', 8, 2).defaultTo(0.00);
    table.decimal('estimated_distance_km', 8, 2);
    table.integer('estimated_duration_minutes');
    table.integer('actual_duration_minutes');
    table.jsonb('route_optimization_result').defaultTo('{}');
    
    // Delivery details
    table.string('pickup_instructions', 500);
    table.string('delivery_instructions', 500);
    table.string('contact_phone', 20);
    table.string('customer_name', 100);
    
    // Performance metrics
    table.decimal('delivery_rating', 3, 2);
    table.text('delivery_feedback');
    table.text('partner_notes');
    table.text('failure_reason');
    table.text('cancellation_reason');
    table.string('cancelled_by', 50);
    
    // Financial information
    table.decimal('delivery_fee', 10, 2).defaultTo(0.00);
    table.decimal('tip_amount', 10, 2).defaultTo(0.00);
    table.decimal('total_earnings', 10, 2).defaultTo(0.00);
    table.decimal('platform_fee', 10, 2).defaultTo(0.00);
    table.decimal('partner_commission', 10, 2).defaultTo(0.00);
    table.boolean('is_paid').defaultTo(false);
    table.timestamp('paid_at');
    
    // Communication
    table.jsonb('sms_notifications').defaultTo('[]');
    table.jsonb('push_notifications').defaultTo('[]');
    table.jsonb('customer_updates').defaultTo('[]');
    table.jsonb('restaurant_updates').defaultTo('[]');
    
    // Metadata
    table.jsonb('assignment_metadata').defaultTo('{}');
    table.jsonb('device_info').defaultTo('{}');
    table.jsonb('weather_conditions').defaultTo('{}');
    
    // Timestamps
    table.timestamps(true, true);
    
    // Indexes
    table.index(['order_id']);
    table.index(['partner_id']);
    table.index(['restaurant_id']);
    table.index(['status']);
    table.index(['assigned_at']);
    table.index(['delivered_at']);
    table.index(['current_latitude', 'current_longitude']);
    
    // Composite indexes
    table.index(['partner_id', 'status']);
    table.index(['order_id', 'status']);
    table.index(['status', 'assigned_at']);
    table.index(['partner_id', 'assigned_at']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.dropTable('delivery_assignments');
};
