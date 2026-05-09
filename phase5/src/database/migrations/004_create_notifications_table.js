/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.createTable('notifications', function(table) {
    // Primary key
    table.uuid('notification_id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    
    // Recipient information
    table.uuid('recipient_id').notNullable();
    table.string('recipient_type', 20).notNullable(); // customer, restaurant, partner, admin
    table.string('recipient_email', 255);
    table.string('recipient_phone', 20);
    table.string('device_token', 500);
    
    // Notification content
    table.string('notification_type', 50).notNullable(); // order_status, payment, promotion, system, marketing
    table.string('notification_category', 50).notNullable(); // transactional, promotional, informational, alert
    table.string('title', 255).notNullable();
    table.text('message').notNullable();
    table.text('message_html');
    table.jsonb('message_data').defaultTo('{}');
    
    // Delivery channels
    table.boolean('send_push').defaultTo(false);
    table.boolean('send_email').defaultTo(false);
    table.boolean('send_sms').defaultTo(false);
    table.boolean('send_webhook').defaultTo(false);
    table.boolean('send_in_app').defaultTo(true);
    
    // Channel-specific content
    table.jsonb('push_content').defaultTo('{}');
    table.jsonb('email_content').defaultTo('{}');
    table.jsonb('sms_content').defaultTo('{}');
    table.jsonb('webhook_content').defaultTo('{}');
    table.jsonb('in_app_content').defaultTo('{}');
    
    // Status and tracking
    table.string('status', 20).defaultTo('pending'); // pending, processing, sent, delivered, failed, cancelled
    table.timestamp('sent_at');
    table.timestamp('delivered_at');
    table.timestamp('read_at');
    table.timestamp('failed_at');
    table.text('failure_reason');
    table.integer('retry_count').defaultTo(0);
    table.timestamp('next_retry_at');
    
    // Priority and scheduling
    table.string('priority', 20).defaultTo('normal'); // low, normal, high, urgent
    table.boolean('is_urgent').defaultTo(false);
    table.timestamp('scheduled_at');
    table.timestamp('expires_at');
    table.boolean('is_scheduled').defaultTo(false);
    
    // Context and metadata
    table.uuid('related_entity_id'); // Order, payment, etc.
    table.string('related_entity_type', 50);
    table.jsonb('context_data').defaultTo('{}');
    table.jsonb('tracking_data').defaultTo('{}');
    table.string('correlation_id', 100);
    table.string('campaign_id', 100);
    
    // Personalization
    table.jsonb('personalization_data').defaultTo('{}');
    table.string('language', 10).defaultTo('en');
    table.string('timezone', 50).defaultTo('UTC');
    table.jsonb('localization_data').defaultTo('{}');
    
    // Engagement metrics
    table.boolean('is_clicked').defaultTo(false);
    table.timestamp('clicked_at');
    table.string('click_action', 100);
    table.jsonb('click_data').defaultTo('{}');
    table.boolean('is_dismissed').defaultTo(false);
    table.timestamp('dismissed_at');
    table.decimal('engagement_score', 3, 2).defaultTo(0.00);
    
    // Delivery results
    table.jsonb('delivery_results').defaultTo('{}');
    table.jsonb('push_results').defaultTo('{}');
    table.jsonb('email_results').defaultTo('{}');
    table.jsonb('sms_results').defaultTo('{}');
    table.jsonb('webhook_results').defaultTo('{}');
    
    // Template information
    table.string('template_id', 100);
    table.string('template_name', 255);
    table.string('template_version', 20);
    table.jsonb('template_data').defaultTo('{}');
    
    // Rate limiting
    table.string('rate_limit_key', 100);
    table.timestamp('rate_limit_reset_at');
    table.integer('rate_limit_count').defaultTo(0);
    
    // Batch processing
    table.string('batch_id', 100);
    table.integer('batch_index');
    table.integer('batch_size');
    table.boolean('is_batch_processed').defaultTo(false);
    
    // Quality and validation
    table.decimal('quality_score', 3, 2).defaultTo(1.00);
    table.string('validation_status', 20).defaultTo('validated');
    table.text('validation_notes');
    table.timestamp('validated_at');
    
    // Analytics tracking
    table.boolean('track_analytics').defaultTo(true);
    table.jsonb('analytics_data').defaultTo('{}');
    table.string('analytics_event_id', 100);
    table.timestamp('analytics_tracked_at');
    
    // Preferences and settings
    table.jsonb('recipient_preferences').defaultTo('{}');
    table.boolean('respects_preferences').defaultTo(true);
    table.string('preference_source', 50); // user, system, default
    
    // Compliance and legal
    table.boolean('is_compliant').defaultTo(true);
    table.string('compliance_notes');
    table.jsonb('legal_metadata').defaultTo('{}');
    table.boolean('requires_consent').defaultTo(false);
    table.timestamp('consent_given_at');
    
    // Cache and performance
    table.string('cache_key', 255);
    table.timestamp('cached_at');
    table.timestamp('cache_expires_at');
    table.boolean('is_cached').defaultTo(false);
    
    // Metadata
    table.jsonb('notification_metadata').defaultTo('{}');
    table.jsonb('tags').defaultTo('[]');
    table.string('department', 100);
    table.string('source', 50); // system, user, automated, third_party
    
    // Timestamps
    table.timestamps(true, true);
    
    // Indexes
    table.index(['recipient_id']);
    table.index(['recipient_type']);
    table.index(['notification_type']);
    table.index(['notification_category']);
    table.index(['status']);
    table.index(['priority']);
    table.index(['created_at']);
    table.index(['scheduled_at']);
    table.index(['sent_at']);
    table.index(['delivered_at']);
    table.index(['read_at']);
    table.index(['related_entity_id']);
    table.index(['related_entity_type']);
    table.index(['template_id']);
    table.index(['batch_id']);
    table.index(['cache_key']);
    
    // Composite indexes
    table.index(['recipient_id', 'status']);
    table.index(['recipient_type', 'notification_type']);
    table.index(['notification_type', 'status']);
    table.index(['status', 'created_at']);
    table.index(['priority', 'status']);
    table.index(['scheduled_at', 'status']);
    table.index(['is_scheduled', 'scheduled_at']);
    table.index(['related_entity_type', 'related_entity_id']);
    
    // Performance indexes
    table.index(['sent_at', 'delivered_at']);
    table.index(['read_at', 'is_clicked']);
    table.index(['engagement_score']);
    table.index(['quality_score']);
    
    // Channel-specific indexes
    table.index(['send_push', 'push_results']);
    table.index(['send_email', 'email_results']);
    table.index(['send_sms', 'sms_results']);
    table.index(['send_webhook', 'webhook_results']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.dropTable('notifications');
};
