/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.createTable('payments', function(table) {
    // Primary key
    table.uuid('payment_id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    
    // Foreign keys
    table.uuid('order_id').notNullable();
    table.foreign('order_id').references('order_id').inTable('orders').onDelete('CASCADE');
    
    table.uuid('customer_id').notNullable();
    table.foreign('customer_id').references('user_id').inTable('users').onDelete('CASCADE');
    
    // Payment details
    table.string('payment_method', 50).notNullable(); // stripe, paypal, razorpay, cod
    table.string('payment_gateway', 50).notNullable();
    table.string('transaction_id', 255).unique();
    table.string('payment_intent_id', 255);
    table.string('charge_id', 255);
    
    // Amount details
    table.decimal('amount', 10, 2).notNullable();
    table.decimal('currency', 3).defaultTo('USD');
    table.decimal('fee_amount', 10, 2).defaultTo(0.00);
    table.decimal('net_amount', 10, 2).notNullable();
    
    // Payment status
    table.enum('status', [
      'pending',
      'processing',
      'succeeded',
      'failed',
      'cancelled',
      'refunded',
      'partially_refunded'
    ]).defaultTo('pending');
    
    // Payment method details
    table.string('card_type', 50);
    table.string('card_last_four', 4);
    table.string('card_brand', 50);
    table.string('wallet_type', 50);
    table.string('upi_id', 255);
    
    // Gateway-specific data
    table.jsonb('gateway_response').defaultTo('{}');
    table.jsonb('gateway_metadata').defaultTo('{}');
    table.jsonb('failure_reason').defaultTo('{}');
    
    // Timing
    table.timestamp('authorized_at');
    table.timestamp('captured_at');
    table.timestamp('failed_at');
    table.timestamp('refunded_at');
    
    // Refund details
    table.decimal('refunded_amount', 10, 2).defaultTo(0.00);
    table.string('refund_reason', 500);
    table.string('refund_id', 255);
    table.jsonb('refund_metadata').defaultTo('{}');
    
    // Risk and fraud
    table.boolean('is_high_risk').defaultTo(false);
    table.string('risk_score', 10);
    table.jsonb('fraud_checks').defaultTo('{}');
    
    // Metadata
    table.string('ip_address', 45);
    table.string('user_agent', 500);
    table.jsonb('payment_metadata').defaultTo('{}');
    
    // Timestamps
    table.timestamps(true, true);
    
    // Indexes
    table.index(['order_id']);
    table.index(['customer_id']);
    table.index(['status']);
    table.index(['payment_method']);
    table.index(['transaction_id']);
    table.index(['payment_intent_id']);
    table.index(['created_at']);
    
    // Composite indexes
    table.index(['order_id', 'status']);
    table.index(['customer_id', 'created_at']);
    table.index(['status', 'created_at']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.dropTable('payments');
};
