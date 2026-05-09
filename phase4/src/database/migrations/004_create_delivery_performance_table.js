/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.createTable('delivery_performance', function(table) {
    // Primary key
    table.uuid('performance_id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    
    // Foreign keys
    table.uuid('partner_id').notNullable();
    table.foreign('partner_id').references('partner_id').inTable('delivery_partners').onDelete('CASCADE');
    
    table.uuid('assignment_id').notNullable();
    table.foreign('assignment_id').references('assignment_id').inTable('delivery_assignments').onDelete('CASCADE');
    
    table.uuid('order_id').notNullable();
    table.foreign('order_id').references('order_id').inTable('orders').onDelete('CASCADE');
    
    // Performance period
    table.date('performance_date').notNullable();
    table.string('period_type', 20).defaultTo('daily'); // daily, weekly, monthly
    table.timestamp('period_start');
    table.timestamp('period_end');
    
    // Delivery metrics
    table.integer('total_deliveries').defaultTo(0);
    table.integer('successful_deliveries').defaultTo(0);
    table.integer('failed_deliveries').defaultTo(0);
    table.integer('cancelled_deliveries').defaultTo(0);
    table.decimal('success_rate', 5, 2).defaultTo(0.00);
    table.decimal('completion_rate', 5, 2).defaultTo(0.00);
    
    // Time metrics
    table.decimal('average_delivery_time', 8, 2).defaultTo(0.00);
    table.decimal('min_delivery_time', 8, 2).defaultTo(0.00);
    table.decimal('max_delivery_time', 8, 2).defaultTo(0.00);
    table.decimal('on_time_delivery_rate', 5, 2).defaultTo(0.00);
    table.decimal('late_delivery_rate', 5, 2).defaultTo(0.00);
    table.decimal('early_delivery_rate', 5, 2).defaultTo(0.00);
    
    // Distance metrics
    table.decimal('total_distance_km', 8, 2).defaultTo(0.00);
    table.decimal('average_distance_km', 8, 2).defaultTo(0.00);
    table.decimal('min_distance_km', 8, 2).defaultTo(0.00);
    table.decimal('max_distance_km', 8, 2).defaultTo(0.00);
    table.decimal('efficiency_km_per_delivery', 8, 2).defaultTo(0.00);
    
    // Speed metrics
    table.decimal('average_speed_kmh', 5, 2).defaultTo(0.00);
    table.decimal('max_speed_kmh', 5, 2).defaultTo(0.00);
    table.decimal('average_pickup_time', 8, 2).defaultTo(0.00);
    table.decimal('average_dropoff_time', 8, 2).defaultTo(0.00);
    
    // Financial metrics
    table.decimal('total_earnings', 10, 2).defaultTo(0.00);
    table.decimal('average_earnings_per_delivery', 10, 2).defaultTo(0.00);
    table.decimal('total_tips', 10, 2).defaultTo(0.00);
    table.decimal('average_tip_per_delivery', 10, 2).defaultTo(0.00);
    table.decimal('earnings_per_km', 10, 2).defaultTo(0.00);
    table.decimal('earnings_per_hour', 10, 2).defaultTo(0.00);
    
    // Customer satisfaction metrics
    table.decimal('average_rating', 3, 2).defaultTo(0.00);
    table.integer('total_ratings').defaultTo(0);
    table.integer('five_star_ratings').defaultTo(0);
    table.integer('four_star_ratings').defaultTo(0);
    table.integer('three_star_ratings').defaultTo(0);
    table.integer('two_star_ratings').defaultTo(0);
    table.integer('one_star_ratings').defaultTo(0);
    table.decimal('rating_distribution', 100); // JSON string of rating breakdown
    
    // Availability metrics
    table.integer('total_online_minutes').defaultTo(0);
    table.integer('total_break_minutes').defaultTo(0);
    table.integer('total_busy_minutes').defaultTo(0);
    table.decimal('online_rate', 5, 2).defaultTo(0.00);
    table.decimal('utilization_rate', 5, 2).defaultTo(0.00);
    table.decimal('deliveries_per_hour', 5, 2).defaultTo(0.00);
    
    // Route optimization metrics
    table.decimal('route_efficiency_score', 3, 2).defaultTo(0.00);
    table.decimal('average_route_deviation_km', 8, 2).defaultTo(0.00);
    table.integer('route_optimizations').defaultTo(0);
    table.decimal('optimization_savings_km', 8, 2).defaultTo(0.00);
    table.decimal('optimization_savings_minutes', 8, 2).defaultTo(0.00);
    
    // Quality metrics
    table.decimal('location_accuracy_score', 3, 2).defaultTo(0.00);
    table.integer('location_updates').defaultTo(0);
    table.decimal('update_frequency', 5, 2).defaultTo(0.00);
    table.integer('communication_events').defaultTo(0);
    table.decimal('communication_score', 3, 2).defaultTo(0.00);
    
    // Incident metrics
    table.integer('traffic_incidents').defaultTo(0);
    table.integer('weather_incidents').defaultTo(0);
    table.integer('vehicle_incidents').defaultTo(0);
    table.integer('customer_complaints').defaultTo(0);
    table.integer('restaurant_complaints').defaultTo(0);
    table.decimal('incident_rate', 5, 2).defaultTo(0.00);
    
    // Ranking and comparison
    table.integer('partner_rank').defaultTo(0);
    table.integer('total_partners').defaultTo(0);
    table.decimal('percentile_rank', 5, 2).defaultTo(0.00);
    table.string('performance_tier', 20); // excellent, good, average, poor
    
    // Goals and targets
    table.decimal('delivery_target', 8, 2).defaultTo(0.00);
    table.decimal('target_achievement_rate', 5, 2).defaultTo(0.00);
    table.decimal('rating_target', 3, 2).defaultTo(4.5);
    table.decimal('rating_achievement_rate', 5, 2).defaultTo(0.00);
    table.decimal('earnings_target', 10, 2).defaultTo(0.00);
    table.decimal('earnings_achievement_rate', 5, 2).defaultTo(0.00);
    
    // Trends and patterns
    table.decimal('delivery_trend', 5, 2); // positive, negative, neutral
    table.decimal('rating_trend', 5, 2);
    table.decimal('earnings_trend', 5, 2);
    table.string('peak_performance_hour', 10);
    table.string('peak_performance_day', 10);
    table.jsonb('performance_patterns').defaultTo('{}');
    
    // Metadata
    table.jsonb('performance_metadata').defaultTo('{}');
    table.jsonb('calculated_metrics').defaultTo('{}');
    table.text('performance_notes');
    table.text('improvement_suggestions');
    
    // Timestamps
    table.timestamps(true, true);
    
    // Indexes
    table.index(['partner_id']);
    table.index(['assignment_id']);
    table.index(['order_id']);
    table.index(['performance_date']);
    table.index(['period_type']);
    table.index(['success_rate']);
    table.index(['average_rating']);
    table.index(['total_earnings']);
    table.index(['partner_rank']);
    table.index(['performance_tier']);
    
    // Composite indexes
    table.index(['partner_id', 'performance_date']);
    table.index(['partner_id', 'period_type']);
    table.index(['performance_date', 'period_type']);
    table.index(['partner_id', 'success_rate']);
    table.index(['partner_id', 'average_rating']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.dropTable('delivery_performance');
};
