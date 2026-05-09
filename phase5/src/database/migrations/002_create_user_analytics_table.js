/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.createTable('user_analytics', function(table) {
    // Primary key
    table.uuid('analytics_id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    
    // User identification
    table.uuid('user_id').notNullable();
    table.string('user_type', 20).notNullable(); // customer, restaurant, partner, admin
    table.string('user_email', 255);
    table.string('user_phone', 20);
    
    // Analytics period
    table.date('analytics_date').notNullable();
    table.string('period_type', 20).defaultTo('daily'); // daily, weekly, monthly
    table.timestamp('period_start');
    table.timestamp('period_end');
    
    // Activity metrics
    table.integer('total_sessions').defaultTo(0);
    table.integer('total_page_views').defaultTo(0);
    table.integer('total_events').defaultTo(0);
    table.decimal('avg_session_duration', 8, 2).defaultTo(0.00);
    table.decimal('avg_page_views_per_session', 5, 2).defaultTo(0.00);
    table.decimal('bounce_rate', 5, 2).defaultTo(0.00);
    table.decimal('session_frequency', 5, 2).defaultTo(0.00);
    
    // Engagement metrics
    table.decimal('engagement_score', 5, 2).defaultTo(0.00);
    table.integer('active_days').defaultTo(0);
    table.decimal('retention_rate', 5, 2).defaultTo(0.00);
    table.decimal('churn_probability', 5, 2).defaultTo(0.00);
    table.string('user_segment', 50); // new, active, at_risk, churned, vip
    
    // Behavioral metrics
    table.jsonb('most_visited_pages').defaultTo('[]');
    table.jsonb('most_used_features').defaultTo('[]');
    table.jsonb('peak_activity_hours').defaultTo('[]');
    table.jsonb('device_usage').defaultTo('{}');
    table.jsonb('location_usage').defaultTo('{}');
    table.jsonb('conversion_events').defaultTo('[]');
    
    // Transaction metrics (for customers)
    table.decimal('total_orders', 8, 2).defaultTo(0.00);
    table.decimal('total_spent', 10, 2).defaultTo(0.00);
    table.decimal('avg_order_value', 10, 2).defaultTo(0.00);
    table.decimal('order_frequency', 5, 2).defaultTo(0.00);
    table.string('favorite_categories').defaultTo('[]');
    table.string('preferred_restaurants').defaultTo('[]');
    
    // Performance metrics (for restaurants)
    table.decimal('total_orders_received', 8, 2).defaultTo(0.00);
    table.decimal('total_revenue', 12, 2).defaultTo(0.00);
    table.decimal('avg_rating', 3, 2).defaultTo(0.00);
    table.integer('total_reviews').defaultTo(0);
    table.decimal('menu_popularity_score', 5, 2).defaultTo(0.00);
    table.decimal('order_completion_rate', 5, 2).defaultTo(0.00);
    
    // Performance metrics (for partners)
    table.decimal('total_deliveries', 8, 2).defaultTo(0.00);
    table.decimal('total_earnings', 10, 2).defaultTo(0.00);
    table.decimal('avg_delivery_time', 8, 2).defaultTo(0.00);
    table.decimal('on_time_delivery_rate', 5, 2).defaultTo(0.00);
    table.decimal('partner_rating', 3, 2).defaultTo(0.00);
    table.decimal('utilization_rate', 5, 2).defaultTo(0.00);
    
    // Predictive analytics
    table.decimal('lifetime_value', 10, 2).defaultTo(0.00);
    table.decimal('predicted_churn_score', 5, 2).defaultTo(0.00);
    table.decimal('predicted_next_order_days', 8, 2).defaultTo(0.00);
    table.decimal('predicted_lifetime_value', 10, 2).defaultTo(0.00);
    table.string('risk_level', 20); // low, medium, high
    
    // Demographics and preferences
    table.string('age_group', 20);
    table.string('gender', 20);
    table.string('income_bracket', 50);
    table.jsonb('preferences').defaultTo('{}');
    table.jsonb('interests').defaultTo('[]');
    table.jsonb('behavioral_patterns').defaultTo('{}');
    
    // Communication metrics
    table.integer('emails_sent').defaultTo(0);
    table.integer('emails_opened').defaultTo(0);
    table.integer('emails_clicked').defaultTo(0);
    table.decimal('email_engagement_rate', 5, 2).defaultTo(0.00);
    table.integer('push_notifications_sent').defaultTo(0);
    table.integer('push_notifications_opened').defaultTo(0);
    table.decimal('push_engagement_rate', 5, 2).defaultTo(0.00);
    
    // Support metrics
    table.integer('support_tickets_created').defaultTo(0);
    table.integer('support_tickets_resolved').defaultTo(0);
    table.decimal('avg_resolution_time_hours', 8, 2).defaultTo(0.00);
    table.decimal('customer_satisfaction_score', 3, 2).defaultTo(0.00);
    
    // Quality and validation
    table.decimal('data_quality_score', 3, 2).defaultTo(1.00);
    table.integer('missing_data_points').defaultTo(0);
    table.timestamp('last_updated_at');
    table.string('updated_by', 100);
    
    // Metadata
    table.jsonb('analytics_metadata').defaultTo('{}');
    table.jsonb('calculated_metrics').defaultTo('{}');
    table.text('analytics_notes');
    
    // Timestamps
    table.timestamps(true, true);
    
    // Indexes
    table.index(['user_id']);
    table.index(['user_type']);
    table.index(['analytics_date']);
    table.index(['period_type']);
    table.index(['user_segment']);
    table.index(['risk_level']);
    table.index(['created_at']);
    table.index(['updated_at']);
    
    // Composite indexes
    table.index(['user_id', 'analytics_date']);
    table.index(['user_type', 'analytics_date']);
    table.index(['analytics_date', 'period_type']);
    table.index(['user_id', 'user_type']);
    table.index(['user_segment', 'analytics_date']);
    
    // Performance indexes
    table.index(['total_orders']);
    table.index(['total_spent']);
    table.index(['engagement_score']);
    table.index(['retention_rate']);
    table.index(['predicted_churn_score']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.dropTable('user_analytics');
};
