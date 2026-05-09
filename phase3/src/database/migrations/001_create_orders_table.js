/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.createTable('orders', function(table) {
    // Primary key
    table.uuid('order_id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    
    // Customer information
    table.uuid('customer_id').notNullable();
    table.foreign('customer_id').references('user_id').inTable('users').onDelete('CASCADE');
    
    // Restaurant information
    table.uuid('restaurant_id').notNullable();
    table.foreign('restaurant_id').references('restaurant_id').inTable('restaurants').onDelete('CASCADE');
    
    // Order details
    table.string('order_number', 20).unique().notNullable();
    table.enum('status', [
      'pending',
      'confirmed',
      'preparing',
      'ready_for_pickup',
      'out_for_delivery',
      'delivered',
      'cancelled',
      'refunded'
    ]).defaultTo('pending');
    
    table.enum('payment_status', [
      'pending',
      'processing',
      'completed',
      'failed',
      'refunded',
      'partially_refunded'
    ]).defaultTo('pending');
    
    table.enum('order_type', ['delivery', 'pickup', 'dine_in']).defaultTo('delivery');
    
    // Pricing
    table.decimal('subtotal', 10, 2).notNullable();
    table.decimal('delivery_charge', 10, 2).defaultTo(0.00);
    table.decimal('service_fee', 10, 2).defaultTo(0.00);
    table.decimal('tax_amount', 10, 2).defaultTo(0.00);
    table.decimal('discount_amount', 10, 2).defaultTo(0.00);
    table.decimal('total_amount', 10, 2).notNullable();
    
    // Delivery information
    table.string('delivery_address_line_1', 255);
    table.string('delivery_address_line_2', 255);
    table.string('delivery_city', 100);
    table.string('delivery_state', 100);
    table.string('delivery_postal_code', 20);
    table.string('delivery_country', 100);
    table.decimal('delivery_latitude', 10, 8);
    table.decimal('delivery_longitude', 11, 8);
    table.string('delivery_instructions', 500);
    table.string('contact_phone', 20);
    
    // Timing
    table.timestamp('scheduled_delivery_time');
    table.timestamp('estimated_delivery_time');
    table.timestamp('actual_delivery_time');
    table.timestamp('pickup_time');
    table.timestamp('ready_time');
    
    // Payment information
    table.string('payment_method', 50); // stripe, paypal, razorpay, cod
    table.string('payment_intent_id', 255);
    table.string('transaction_id', 255);
    table.decimal('paid_amount', 10, 2).defaultTo(0.00);
    
    // Customer notes
    table.text('customer_notes');
    table.text('restaurant_notes');
    table.text('delivery_notes');
    
    // Cancellation information
    table.timestamp('cancelled_at');
    table.string('cancellation_reason', 500);
    table.string('cancelled_by', 50); // customer, restaurant, system
    
    // Refund information
    table.timestamp('refunded_at');
    table.decimal('refund_amount', 10, 2).defaultTo(0.00);
    table.string('refund_reason', 500);
    table.string('refund_id', 255);
    
    // Metadata
    table.jsonb('order_metadata').defaultTo('{}');
    table.jsonb('payment_metadata').defaultTo('{}');
    table.jsonb('delivery_metadata').defaultTo('{}');
    
    // Timestamps
    table.timestamps(true, true);
    
    // Indexes
    table.index(['customer_id']);
    table.index(['restaurant_id']);
    table.index(['status']);
    table.index(['payment_status']);
    table.index(['order_type']);
    table.index(['created_at']);
    table.index(['scheduled_delivery_time']);
    table.index(['order_number']);
    
    // Composite indexes
    table.index(['customer_id', 'status']);
    table.index(['restaurant_id', 'status']);
    table.index(['status', 'created_at']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.dropTable('orders');
};
