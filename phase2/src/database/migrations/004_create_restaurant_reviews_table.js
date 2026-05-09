/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.createTable('restaurant_reviews', function(table) {
    // Primary key
    table.uuid('review_id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    
    // Foreign keys
    table.uuid('restaurant_id').notNullable();
    table.foreign('restaurant_id').references('restaurant_id').inTable('restaurants').onDelete('CASCADE');
    
    table.uuid('user_id').notNullable();
    table.foreign('user_id').references('user_id').inTable('users').onDelete('CASCADE');
    
    // Review content
    table.text('review_text').notNullable();
    table.integer('rating').notNullable().checkBetween([1, 5]);
    
    // Review metadata
    table.string('order_id', 100); // Reference to order (if applicable)
    table.jsonb('review_images').defaultTo('[]');
    table.boolean('is_verified_purchase').defaultTo(false);
    
    // Response from restaurant
    table.text('restaurant_response');
    table.timestamp('restaurant_response_at');
    
    // AI analysis
    table.decimal('sentiment_score', 3, 2); // -1 to 1
    table.jsonb('ai_tags').defaultTo('[]');
    table.text('ai_summary');
    
    // Moderation
    table.boolean('is_approved').defaultTo(true);
    table.boolean('is_flagged').defaultTo(false);
    table.text('flag_reason');
    
    // Timestamps
    table.timestamps(true, true);
    
    // Indexes
    table.index(['restaurant_id']);
    table.index(['user_id']);
    table.index(['restaurant_id', 'rating']);
    table.index(['restaurant_id', 'is_approved']);
    table.index(['is_flagged']);
    table.index(['sentiment_score']);
    
    // Unique constraint: one review per user per restaurant
    table.unique(['restaurant_id', 'user_id']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.dropTable('restaurant_reviews');
};
