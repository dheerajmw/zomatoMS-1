/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.createTable('delivery_partners', function(table) {
    // Primary key
    table.uuid('partner_id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    
    // Personal information
    table.string('first_name', 100).notNullable();
    table.string('last_name', 100).notNullable();
    table.string('email', 255).unique().notNullable();
    table.string('phone', 20).unique().notNullable();
    table.string('password_hash', 255).notNullable();
    
    // Profile information
    table.string('profile_image_url', 500);
    table.date('date_of_birth');
    table.string('gender', 20);
    table.string('nationality', 100);
    
    // Address information
    table.string('address_line_1', 255);
    table.string('address_line_2', 255);
    table.string('city', 100);
    table.string('state', 100);
    table.string('postal_code', 20);
    table.string('country', 100).defaultTo('USA');
    table.decimal('home_latitude', 10, 8);
    table.decimal('home_longitude', 11, 8);
    
    // Vehicle information
    table.enum('vehicle_type', ['bicycle', 'motorcycle', 'car', 'scooter', 'van', 'truck']).notNullable();
    table.string('vehicle_make', 100);
    table.string('vehicle_model', 100);
    table.string('vehicle_color', 50);
    table.string('license_plate', 20);
    table.string('vehicle_registration_number', 50);
    table.date('vehicle_registration_expiry');
    table.string('vehicle_image_url', 500);
    
    // Documentation
    table.string('driver_license_number', 50);
    table.date('driver_license_expiry');
    table.string('driver_license_image_url', 500);
    table.string('vehicle_insurance_number', 50);
    table.date('vehicle_insurance_expiry');
    table.string('vehicle_insurance_image_url', 500);
    table.string('background_check_id', 100);
    table.date('background_check_expiry');
    
    // Work preferences
    table.jsonb('working_hours').defaultTo('{}');
    table.jsonb('preferred_areas').defaultTo('[]');
    table.decimal('max_delivery_radius_km', 5, 2).defaultTo(15.00);
    table.integer('max_concurrent_orders').defaultTo(3);
    table.boolean('accepts_cash_orders').defaultTo(true);
    table.boolean('accepts_card_orders').defaultTo(true);
    
    // Status and availability
    table.enum('status', ['pending', 'active', 'inactive', 'suspended', 'terminated']).defaultTo('pending');
    table.enum('availability_status', ['online', 'offline', 'busy', 'break']).defaultTo('offline');
    table.timestamp('last_online_at');
    table.timestamp('last_offline_at');
    table.timestamp('last_activity_at');
    
    // Performance metrics
    table.decimal('rating', 3, 2).defaultTo(0.00);
    table.integer('total_deliveries').defaultTo(0);
    table.integer('total_reviews').defaultTo(0);
    table.decimal('average_delivery_time', 8, 2).defaultTo(0.00);
    table.decimal('on_time_delivery_rate', 5, 2).defaultTo(0.00);
    table.decimal('completion_rate', 5, 2).defaultTo(0.00);
    
    // Financial information
    table.decimal('total_earnings', 10, 2).defaultTo(0.00);
    table.decimal('current_balance', 10, 2).defaultTo(0.00);
    table.string('bank_account_number', 50);
    table.string('bank_routing_number', 50);
    table.string('bank_name', 100);
    table.string('paypal_email', 255);
    
    // Location tracking
    table.decimal('current_latitude', 10, 8);
    table.decimal('current_longitude', 11, 8);
    table.timestamp('location_updated_at');
    table.decimal('battery_level', 5, 2);
    table.boolean('is_charging').defaultTo(false);
    table.string('device_token', 500);
    
    // Verification and compliance
    table.boolean('is_verified').defaultTo(false);
    table.boolean('is_background_checked').defaultTo(false);
    table.boolean('is_insured').defaultTo(false);
    table.boolean('is_trained').defaultTo(false);
    table.timestamp('verified_at');
    table.timestamp('background_checked_at');
    table.timestamp('insured_at');
    table.timestamp('trained_at');
    
    // Emergency contact
    table.string('emergency_contact_name', 100);
    table.string('emergency_contact_phone', 20);
    table.string('emergency_contact_relationship', 50);
    
    // Notes and metadata
    table.text('admin_notes');
    table.jsonb('partner_metadata').defaultTo('{}');
    table.jsonb('device_info').defaultTo('{}');
    
    // Timestamps
    table.timestamps(true, true);
    
    // Indexes
    table.index(['email']);
    table.index(['phone']);
    table.index(['status']);
    table.index(['availability_status']);
    table.index(['vehicle_type']);
    table.index(['rating']);
    table.index(['created_at']);
    table.index(['last_online_at']);
    table.index(['current_latitude', 'current_longitude']);
    
    // Composite indexes
    table.index(['status', 'availability_status']);
    table.index(['vehicle_type', 'status']);
    table.index(['rating', 'total_deliveries']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.dropTable('delivery_partners');
};
