/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.createTable('search_logs', function(table) {
    // Primary key
    table.uuid('log_id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    
    // User information (optional - can be anonymous)
    table.uuid('user_id').nullable();
    table.foreign('user_id').references('user_id').inTable('users').onDelete('SET NULL');
    
    // Search query
    table.text('search_query').notNullable();
    table.string('search_type', 50).defaultTo('text'); // text, location, cuisine, etc.
    
    // Search parameters (JSON)
    table.jsonb('search_filters').defaultTo('{}');
    table.jsonb('search_location').defaultTo('{}'); // lat, lng, radius
    
    // Results
    table.integer('results_count').defaultTo(0);
    table.jsonb('top_results').defaultTo('[]'); // Top restaurant IDs
    
    // AI enhancement
    table.boolean('ai_enhanced').defaultTo(false);
    table.text('ai_processed_query');
    table.jsonb('ai_extracted_entities').defaultTo('{}');
    
    // User interaction
    table.string('session_id', 100);
    table.string('ip_address', 45);
    table.string('user_agent', 500);
    
    // Timestamps
    table.timestamp('created_at').defaultTo(knex.fn.now());
    
    // Indexes
    table.index(['user_id']);
    table.index(['search_query']);
    table.index(['search_type']);
    table.index(['created_at']);
    table.index(['ai_enhanced']);
    
    // Full-text search index
    table.index(['search_query'], { type: 'fulltext' });
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.dropTable('search_logs');
};
