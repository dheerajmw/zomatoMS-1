/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.createTable('analytics_events', function(table) {
    // Primary key
    table.uuid('event_id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    
    // Event identification
    table.string('event_name', 100).notNullable();
    table.string('event_category', 50).notNullable();
    table.string('event_type', 50).notNullable();
    table.string('event_source', 50).notNullable(); // web, mobile, api, system
    
    // User and session information
    table.uuid('user_id');
    table.uuid('session_id');
    table.string('user_type', 20); // customer, restaurant, partner, admin
    table.string('user_agent', 500);
    table.string('ip_address', 45);
    table.decimal('latitude', 10, 8);
    table.decimal('longitude', 11, 8);
    table.string('country_code', 5);
    table.string('city', 100);
    table.string('region', 100);
    
    // Event properties
    table.jsonb('event_properties').defaultTo('{}');
    table.jsonb('user_properties').defaultTo('{}');
    table.jsonb('session_properties').defaultTo('{}');
    table.jsonb('device_properties').defaultTo('{}');
    table.jsonb('location_properties').defaultTo('{}');
    
    // Timestamps
    table.timestamp('event_timestamp').defaultTo(knex.fn.now());
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.timestamp('updated_at').defaultTo(knex.fn.now());
    
    // Processing status
    table.boolean('processed').defaultTo(false);
    table.timestamp('processed_at');
    table.string('processing_status', 20).defaultTo('pending'); // pending, processed, failed
    table.text('processing_error');
    
    // Metadata
    table.jsonb('event_metadata').defaultTo('{}');
    table.string('correlation_id', 100);
    table.string('parent_event_id', 100);
    table.integer('event_sequence');
    
    // Indexes
    table.index(['event_name']);
    table.index(['event_category']);
    table.index(['event_type']);
    table.index(['event_source']);
    table.index(['user_id']);
    table.index(['session_id']);
    table.index(['user_type']);
    table.index(['event_timestamp']);
    table.index(['created_at']);
    table.index(['processed']);
    table.index(['processing_status']);
    
    // Composite indexes
    table.index(['event_name', 'event_timestamp']);
    table.index(['user_id', 'event_timestamp']);
    table.index(['session_id', 'event_timestamp']);
    table.index(['event_category', 'event_type']);
    table.index(['event_source', 'event_timestamp']);
    table.index(['processed', 'processing_status']);
    
    // Time-based indexes for analytics queries
    table.index(['event_timestamp', 'event_name']);
    table.index(['event_timestamp', 'event_category']);
    table.index(['event_timestamp', 'user_type']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.dropTable('analytics_events');
};
