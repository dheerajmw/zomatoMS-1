/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.createTable('restaurants', function(table) {
    // Primary key
    table.uuid('restaurant_id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    
    // Restaurant owner (foreign key to users table)
    table.uuid('owner_id').notNullable();
    table.foreign('owner_id').references('user_id').inTable('users').onDelete('CASCADE');
    
    // Basic restaurant information
    table.string('name', 255).notNullable();
    table.text('description');
    table.string('cuisine_type', 100).notNullable();
    table.string('phone', 20);
    table.string('email', 255);
    
    // Address and location
    table.string('address_line_1', 255);
    table.string('address_line_2', 255);
    table.string('city', 100);
    table.string('state', 100);
    table.string('postal_code', 20);
    table.string('country', 100);
    table.decimal('latitude', 10, 8);
    table.decimal('longitude', 11, 8);
    
    // Operating hours (JSON object)
    table.jsonb('operating_hours').defaultTo('{}');
    
    // Delivery information
    table.decimal('delivery_radius', 5, 2).defaultTo(10.00); // in km
    table.decimal('min_order_amount', 10, 2).defaultTo(0.00);
    table.decimal('delivery_charge', 10, 2).defaultTo(0.00);
    table.boolean('is_delivery_available').defaultTo(true);
    
    // Rating and reviews
    table.decimal('rating', 3, 2).defaultTo(0.00);
    table.integer('review_count').defaultTo(0);
    
    // Status and verification
    table.boolean('is_active').defaultTo(true);
    table.boolean('is_verified').defaultTo(false);
    table.boolean('is_featured').defaultTo(false);
    table.string('verification_status', 20).defaultTo('pending'); // pending, approved, rejected
    
    // Business details
    table.string('license_number', 100);
    table.string('tax_id', 100);
    table.string('website', 500);
    table.string('social_media', 1000); // JSON string for social media links
    
    // Images and media
    table.string('logo_url', 500);
    table.string('banner_url', 500);
    table.jsonb('gallery_images').defaultTo('[]');
    
    // SEO and marketing
    table.string('slug', 255).unique();
    table.text('meta_description');
    table.jsonb('tags').defaultTo('[]');
    
    // AI-generated content
    table.text('ai_description');
    table.text('ai_tagline');
    table.boolean('ai_content_generated').defaultTo(false);
    
    // Timestamps
    table.timestamps(true, true);
    
    // Indexes
    table.index(['owner_id']);
    table.index(['cuisine_type']);
    table.index(['city', 'state']);
    table.index(['is_active', 'is_verified']);
    table.index(['rating']);
    table.index(['is_featured']);
    table.index(['slug']);
    
    // Geospatial index for location-based searches
    table.index(['latitude', 'longitude']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.dropTable('restaurants');
};
