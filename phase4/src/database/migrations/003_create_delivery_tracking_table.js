/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.createTable('delivery_tracking', function(table) {
    // Primary key
    table.uuid('tracking_id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    
    // Foreign keys
    table.uuid('assignment_id').notNullable();
    table.foreign('assignment_id').references('assignment_id').inTable('delivery_assignments').onDelete('CASCADE');
    
    table.uuid('partner_id').notNullable();
    table.foreign('partner_id').references('partner_id').inTable('delivery_partners').onDelete('CASCADE');
    
    table.uuid('order_id').notNullable();
    table.foreign('order_id').references('order_id').inTable('orders').onDelete('CASCADE');
    
    // Location data
    table.decimal('latitude', 10, 8).notNullable();
    table.decimal('longitude', 11, 8).notNullable();
    table.decimal('accuracy', 8, 2);
    table.decimal('altitude', 8, 2);
    table.decimal('speed', 8, 2);
    table.decimal('heading', 5, 2);
    
    // Location context
    table.string('location_type', 50); // pickup, delivery, transit, stop
    table.string('address', 255);
    table.string('landmark', 255);
    table.string('area', 100);
    table.string('city', 100);
    table.string('state', 100);
    table.string('postal_code', 20);
    
    // Device information
    table.string('device_type', 50); // mobile, tablet, vehicle_tracker
    table.string('device_id', 100);
    table.string('app_version', 50);
    table.string('os_version', 50);
    table.decimal('battery_level', 5, 2);
    table.boolean('is_charging').defaultTo(false);
    table.string('network_type', 20); // wifi, 4g, 3g, 2g, none
    table.decimal('signal_strength', 5, 2);
    
    // Movement data
    table.decimal('distance_from_previous', 8, 2);
    table.decimal('time_from_previous', 8, 2);
    table.decimal('speed_between_points', 8, 2);
    table.boolean('is_moving').defaultTo(false);
    table.boolean('is_stopped').defaultTo(false);
    table.integer('stop_duration_seconds');
    
    // Route information
    table.decimal('distance_to_pickup', 8, 2);
    table.decimal('distance_to_delivery', 8, 2);
    table.decimal('estimated_time_to_pickup', 8, 2);
    table.decimal('estimated_time_to_delivery', 8, 2);
    table.decimal('route_deviation_km', 8, 2);
    table.boolean('is_on_route').defaultTo(true);
    
    // Environmental data
    table.decimal('temperature', 5, 2);
    table.decimal('humidity', 5, 2);
    table.decimal('weather_condition_id', 5);
    table.string('weather_description', 100);
    table.decimal('visibility_km', 4, 2);
    table.decimal('wind_speed_kmh', 5, 2);
    table.decimal('wind_direction_degrees', 5, 2);
    
    // Traffic data
    table.decimal('traffic_level', 3, 2); // 0-5 scale
    table.string('traffic_condition', 50); // light, moderate, heavy, severe
    table.decimal('average_speed_kmh', 5, 2);
    table.decimal('congestion_factor', 3, 2);
    table.integer('estimated_delay_minutes');
    
    // Event data
    table.string('event_type', 50); // start, stop, pickup, delivery, break, offline
    table.text('event_description');
    table.jsonb('event_data').defaultTo('{}');
    
    // Quality and validation
    table.boolean('is_valid_location').defaultTo(true);
    table.string('validation_status', 20); // valid, invalid, suspicious
    table.text('validation_notes');
    table.decimal('confidence_score', 3, 2); // 0-1 scale
    
    // Privacy settings
    table.boolean('share_with_customer').defaultTo(true);
    table.boolean('share_with_restaurant').defaultTo(true);
    table.boolean('is_anonymous').defaultTo(false);
    
    // Metadata
    table.jsonb('tracking_metadata').defaultTo('{}');
    table.jsonb('sensor_data').defaultTo('{}');
    table.jsonb('additional_attributes').defaultTo('{}');
    
    // Timestamps
    table.timestamp('recorded_at').defaultTo(knex.fn.now());
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.timestamp('updated_at').defaultTo(knex.fn.now());
    
    // Indexes
    table.index(['assignment_id']);
    table.index(['partner_id']);
    table.index(['order_id']);
    table.index(['recorded_at']);
    table.index(['latitude', 'longitude']);
    table.index(['location_type']);
    table.index(['event_type']);
    table.index(['is_valid_location']);
    
    // Composite indexes
    table.index(['assignment_id', 'recorded_at']);
    table.index(['partner_id', 'recorded_at']);
    table.index(['order_id', 'recorded_at']);
    table.index(['latitude', 'longitude', 'recorded_at']);
    
    // Spatial index (PostGIS would be better, but using regular index for compatibility)
    table.index(['latitude', 'longitude', 'recorded_at'], 'idx_tracking_spatial');
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.dropTable('delivery_tracking');
};
