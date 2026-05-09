/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.createTable('reports', function(table) {
    // Primary key
    table.uuid('report_id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    
    // Report identification
    table.string('report_name', 255).notNullable();
    table.string('report_type', 50).notNullable(); // analytics, financial, operational, performance
    table.string('report_category', 50).notNullable(); // daily, weekly, monthly, quarterly, yearly, custom
    table.string('report_format', 20).defaultTo('json'); // json, csv, excel, pdf
    table.string('report_status', 20).defaultTo('pending'); // pending, generating, completed, failed
    
    // Report parameters
    table.jsonb('report_parameters').defaultTo('{}');
    table.jsonb('filters').defaultTo('{}');
    table.jsonb('dimensions').defaultTo('[]');
    table.jsonb('metrics').defaultTo('[]');
    table.jsonb('groupings').defaultTo('[]');
    table.jsonb('sortings').defaultTo('[]');
    
    // Date range
    table.date('start_date').notNullable();
    table.date('end_date').notNullable();
    table.string('timezone', 50).defaultTo('UTC');
    
    // User information
    table.uuid('created_by').notNullable();
    table.string('created_by_type', 20).notNullable(); // admin, restaurant, partner, customer
    table.uuid('requested_by');
    table.string('requested_by_type', 20);
    
    // Processing information
    table.timestamp('generation_started_at');
    table.timestamp('generation_completed_at');
    table.decimal('generation_duration_seconds', 8, 2);
    table.integer('total_records_processed');
    table.text('generation_error');
    table.jsonb('generation_metadata').defaultTo('{}');
    
    // Report content
    table.jsonb('report_data').defaultTo('{}');
    table.jsonb('summary_data').defaultTo('{}');
    table.jsonb('chart_data').defaultTo('{}');
    table.jsonb('table_data').defaultTo('[]');
    table.text('report_content'); // For formatted reports (HTML, etc.)
    
    // File information
    table.string('file_path', 500);
    table.string('file_name', 255);
    table.string('file_type', 50);
    table.decimal('file_size_bytes', 12);
    table.string('file_url', 500);
    table.timestamp('file_generated_at');
    table.timestamp('file_expires_at');
    
    // Access control
    table.boolean('is_public').defaultTo(false);
    table.jsonb('allowed_users').defaultTo('[]');
    table.jsonb('allowed_roles').defaultTo('[]');
    table.jsonb('access_permissions').defaultTo('{}');
    
    // Scheduling
    table.boolean('is_scheduled').defaultTo(false);
    table.string('schedule_type', 20); // daily, weekly, monthly, quarterly, yearly
    table.jsonb('schedule_config').defaultTo('{}');
    table.timestamp('next_run_at');
    table.boolean('is_active').defaultTo(true);
    
    // Notification settings
    table.boolean('send_notification').defaultTo(false);
    table.jsonb('notification_recipients').defaultTo('[]');
    table.string('notification_type', 20); // email, push, webhook
    table.jsonb('notification_config').defaultTo('{}');
    table.timestamp('last_notified_at');
    
    // Performance metrics
    table.integer('view_count').defaultTo(0);
    table.integer('download_count').defaultTo(0);
    table.timestamp('last_viewed_at');
    table.timestamp('last_downloaded_at');
    table.decimal('avg_generation_time', 8, 2).defaultTo(0.00);
    
    // Quality and validation
    table.decimal('data_quality_score', 3, 2).defaultTo(1.00);
    table.text('validation_notes');
    table.string('validation_status', 20).defaultTo('validated');
    table.timestamp('validated_at');
    table.string('validated_by', 100);
    
    // Caching
    table.string('cache_key', 255);
    table.timestamp('cached_at');
    table.timestamp('cache_expires_at');
    table.boolean('is_cached').defaultTo(false);
    
    // Version control
    table.integer('version').defaultTo(1);
    table.uuid('parent_report_id');
    table.string('change_description', 500);
    table.boolean('is_latest').defaultTo(true);
    
    // Metadata
    table.jsonb('report_metadata').defaultTo('{}');
    table.text('report_description');
    table.jsonb('tags').defaultTo('[]');
    table.string('department', 100);
    table.string('priority', 20).defaultTo('medium'); // low, medium, high, critical
    
    // Timestamps
    table.timestamps(true, true);
    
    // Indexes
    table.index(['report_name']);
    table.index(['report_type']);
    table.index(['report_category']);
    table.index(['report_status']);
    table.index(['created_by']);
    table.index(['start_date']);
    table.index(['end_date']);
    table.index(['created_at']);
    table.index(['generation_completed_at']);
    table.index(['is_scheduled']);
    table.index(['is_active']);
    table.index(['is_public']);
    table.index(['cache_key']);
    table.index(['version']);
    
    // Composite indexes
    table.index(['report_type', 'report_category']);
    table.index(['created_by', 'created_at']);
    table.index(['start_date', 'end_date']);
    table.index(['report_status', 'created_at']);
    table.index(['is_scheduled', 'next_run_at']);
    table.index(['is_active', 'report_type']);
    
    // Performance indexes
    table.index(['generation_completed_at', 'report_type']);
    table.index(['view_count']);
    table.index(['download_count']);
    table.index(['data_quality_score']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.dropTable('reports');
};
