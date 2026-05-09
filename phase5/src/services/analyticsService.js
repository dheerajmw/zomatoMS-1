const { getDB } = require('../database/connection');
const logger = require('../utils/logger');
const { v4: uuidv4 } = require('uuid');
const moment = require('moment');

class AnalyticsService {
  constructor() {
    this.db = getDB();
  }

  /**
   * Track an analytics event
   * @param {Object} eventData - Event data
   * @returns {Promise<Object>} Created event
   */
  async trackEvent(eventData) {
    try {
      const event = {
        event_id: uuidv4(),
        event_name: eventData.event_name,
        event_category: eventData.event_category,
        event_type: eventData.event_type,
        event_source: eventData.event_source || 'api',
        user_id: eventData.user_id,
        session_id: eventData.session_id,
        user_type: eventData.user_type,
        user_agent: eventData.user_agent,
        ip_address: eventData.ip_address,
        latitude: eventData.latitude,
        longitude: eventData.longitude,
        country_code: eventData.country_code,
        city: eventData.city,
        region: eventData.region,
        event_properties: eventData.event_properties || {},
        user_properties: eventData.user_properties || {},
        session_properties: eventData.session_properties || {},
        device_properties: eventData.device_properties || {},
        location_properties: eventData.location_properties || {},
        event_timestamp: eventData.timestamp || new Date(),
        correlation_id: eventData.correlation_id,
        parent_event_id: eventData.parent_event_id,
        event_sequence: eventData.event_sequence,
        event_metadata: eventData.event_metadata || {}
      };

      const [createdEvent] = await this.db('analytics_events').insert(event).returning('*');
      
      logger.debug('Analytics event tracked', {
        event_id: createdEvent.event_id,
        event_name: createdEvent.event_name,
        user_id: createdEvent.user_id
      });

      return createdEvent;
    } catch (error) {
      logger.error('Error tracking analytics event:', error);
      throw error;
    }
  }

  /**
   * Batch track multiple events
   * @param {Array} eventsData - Array of event data
   * @returns {Promise<Array>} Created events
   */
  async trackEventsBatch(eventsData) {
    try {
      const events = eventsData.map(eventData => ({
        event_id: uuidv4(),
        event_name: eventData.event_name,
        event_category: eventData.event_category,
        event_type: eventData.event_type,
        event_source: eventData.event_source || 'api',
        user_id: eventData.user_id,
        session_id: eventData.session_id,
        user_type: eventData.user_type,
        user_agent: eventData.user_agent,
        ip_address: eventData.ip_address,
        latitude: eventData.latitude,
        longitude: eventData.longitude,
        country_code: eventData.country_code,
        city: eventData.city,
        region: eventData.region,
        event_properties: eventData.event_properties || {},
        user_properties: eventData.user_properties || {},
        session_properties: eventData.session_properties || {},
        device_properties: eventData.device_properties || {},
        location_properties: eventData.location_properties || {},
        event_timestamp: eventData.timestamp || new Date(),
        correlation_id: eventData.correlation_id,
        parent_event_id: eventData.parent_event_id,
        event_sequence: eventData.event_sequence,
        event_metadata: eventData.event_metadata || {}
      }));

      const createdEvents = await this.db('analytics_events').insert(events).returning('*');
      
      logger.info('Analytics events batch tracked', {
        events_count: createdEvents.length
      });

      return createdEvents;
    } catch (error) {
      logger.error('Error tracking analytics events batch:', error);
      throw error;
    }
  }

  /**
   * Get analytics events with filters
   * @param {Object} filters - Query filters
   * @returns {Promise<Object>} Events data
   */
  async getEvents(filters = {}) {
    try {
      const {
        event_name,
        event_category,
        event_type,
        event_source,
        user_id,
        user_type,
        date_from,
        date_to,
        page = 1,
        limit = 100,
        sort_by = 'event_timestamp',
        sort_order = 'desc'
      } = filters;

      let query = this.db('analytics_events');

      // Apply filters
      if (event_name) {
        query = query.where('event_name', event_name);
      }

      if (event_category) {
        query = query.where('event_category', event_category);
      }

      if (event_type) {
        query = query.where('event_type', event_type);
      }

      if (event_source) {
        query = query.where('event_source', event_source);
      }

      if (user_id) {
        query = query.where('user_id', user_id);
      }

      if (user_type) {
        query = query.where('user_type', user_type);
      }

      if (date_from) {
        query = query.where('event_timestamp', '>=', date_from);
      }

      if (date_to) {
        query = query.where('event_timestamp', '<=', date_to);
      }

      // Get total count
      const totalQuery = query.clone().clearSelect().clearOrder().count('* as total');
      const [{ total }] = await totalQuery;

      // Apply sorting and pagination
      const validSortFields = ['event_timestamp', 'created_at', 'event_name', 'event_category'];
      const sortField = validSortFields.includes(sort_by) ? sortBy : 'event_timestamp';
      const sortDirection = sort_order === 'asc' ? 'asc' : 'desc';

      const events = await query
        .select('*')
        .orderBy(sortField, sortDirection)
        .limit(limit)
        .offset((page - 1) * limit);

      return {
        events,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: parseInt(total),
          totalPages: Math.ceil(total / limit)
        }
      };
    } catch (error) {
      logger.error('Error getting analytics events:', error);
      throw error;
    }
  }

  /**
   * Get event statistics
   * @param {Object} filters - Filters
   * @returns {Promise<Object>} Event statistics
   */
  async getEventStatistics(filters = {}) {
    try {
      const {
        event_name,
        event_category,
        event_type,
        event_source,
        user_type,
        date_from,
        date_to
      } = filters;

      let query = this.db('analytics_events');

      // Apply filters
      if (event_name) {
        query = query.where('event_name', event_name);
      }

      if (event_category) {
        query = query.where('event_category', event_category);
      }

      if (event_type) {
        query = query.where('event_type', event_type);
      }

      if (event_source) {
        query = query.where('event_source', event_source);
      }

      if (user_type) {
        query = query.where('user_type', user_type);
      }

      if (date_from) {
        query = query.where('event_timestamp', '>=', date_from);
      }

      if (date_to) {
        query = query.where('event_timestamp', '<=', date_to);
      }

      const stats = await query
        .select(
          this.db.raw('COUNT(*) as total_events'),
          this.db.raw('COUNT(DISTINCT user_id) as unique_users'),
          this.db.raw('COUNT(DISTINCT session_id) as unique_sessions'),
          this.db.raw('COUNT(DISTINCT DATE(event_timestamp)) as active_days')
        )
        .first();

      // Get event name breakdown
      const eventBreakdown = await query.clone()
        .select('event_name', this.db.raw('COUNT(*) as count'))
        .groupBy('event_name')
        .orderBy('count', 'desc')
        .limit(10);

      // Get event category breakdown
      const categoryBreakdown = await query.clone()
        .select('event_category', this.db.raw('COUNT(*) as count'))
        .groupBy('event_category')
        .orderBy('count', 'desc');

      // Get user type breakdown
      const userTypeBreakdown = await query.clone()
        .select('user_type', this.db.raw('COUNT(*) as count'))
        .groupBy('user_type')
        .orderBy('count', 'desc');

      // Get source breakdown
      const sourceBreakdown = await query.clone()
        .select('event_source', this.db.raw('COUNT(*) as count'))
        .groupBy('event_source')
        .orderBy('count', 'desc');

      return {
        ...stats,
        total_events: parseInt(stats.total_events) || 0,
        unique_users: parseInt(stats.unique_users) || 0,
        unique_sessions: parseInt(stats.unique_sessions) || 0,
        active_days: parseInt(stats.active_days) || 0,
        event_breakdown: eventBreakdown,
        category_breakdown: categoryBreakdown,
        user_type_breakdown: userTypeBreakdown,
        source_breakdown: sourceBreakdown
      };
    } catch (error) {
      logger.error('Error getting event statistics:', error);
      throw error;
    }
  }

  /**
   * Get user analytics
   * @param {Object} filters - Filters
   * @returns {Promise<Object>} User analytics data
   */
  async getUserAnalytics(filters = {}) {
    try {
      const {
        user_id,
        user_type,
        date_from,
        date_to,
        period_type = 'daily'
      } = filters;

      let query = this.db('user_analytics');

      // Apply filters
      if (user_id) {
        query = query.where('user_id', user_id);
      }

      if (user_type) {
        query = query.where('user_type', user_type);
      }

      if (date_from) {
        query = query.where('analytics_date', '>=', date_from);
      }

      if (date_to) {
        query = query.where('analytics_date', '<=', date_to);
      }

      if (period_type) {
        query = query.where('period_type', period_type);
      }

      const analytics = await query
        .select('*')
        .orderBy('analytics_date', 'desc');

      return {
        success: true,
        message: 'User analytics retrieved successfully',
        data: analytics
      };
    } catch (error) {
      logger.error('Error getting user analytics:', error);
      throw error;
    }
  }

  /**
   * Calculate user analytics for a period
   * @param {Object} calculationData - Calculation parameters
   * @returns {Promise<Object>} Calculated analytics
   */
  async calculateUserAnalytics(calculationData) {
    try {
      const {
        user_id,
        user_type,
        analytics_date,
        period_type = 'daily'
      } = calculationData;

      // Get events for the period
      const startDate = moment(analytics_date).startOf(period_type).toDate();
      const endDate = moment(analytics_date).endOf(period_type).toDate();

      const eventsQuery = this.db('analytics_events')
        .where('user_id', user_id)
        .where('user_type', user_type)
        .where('event_timestamp', '>=', startDate)
        .where('event_timestamp', '<=', endDate);

      // Calculate basic metrics
      const [eventStats] = await eventsQuery
        .clone()
        .select(
          this.db.raw('COUNT(*) as total_events'),
          this.db.raw('COUNT(DISTINCT session_id) as total_sessions'),
          this.db.raw('COUNT(DISTINCT DATE(event_timestamp)) as active_days')
        )
        .first();

      // Calculate session metrics
      const [sessionStats] = await eventsQuery
        .clone()
        .select(
          this.db.raw('AVG(CASE WHEN event_name = \'session_start\' THEN 1 ELSE 0 END) as bounce_rate'),
          this.db.raw('AVG(session_duration) as avg_session_duration')
        )
        .first();

      // Calculate engagement metrics
      const engagementScore = this.calculateEngagementScore(eventStats, sessionStats);

      // Get user-specific metrics based on type
      const userMetrics = await this.getUserSpecificMetrics(user_id, user_type, startDate, endDate);

      const analyticsData = {
        analytics_id: uuidv4(),
        user_id,
        user_type,
        analytics_date,
        period_type,
        period_start: startDate,
        period_end: endDate,
        total_sessions: parseInt(eventStats.total_sessions) || 0,
        total_events: parseInt(eventStats.total_events) || 0,
        avg_session_duration: parseFloat(sessionStats.avg_session_duration) || 0,
        bounce_rate: parseFloat(sessionStats.bounce_rate) || 0,
        engagement_score: engagementScore,
        active_days: parseInt(eventStats.active_days) || 0,
        ...userMetrics
      };

      // Check if analytics already exists for this period
      const existing = await this.db('user_analytics')
        .where({
          user_id,
          user_type,
          analytics_date,
          period_type
        })
        .first();

      if (existing) {
        // Update existing record
        const [updated] = await this.db('user_analytics')
          .where({ analytics_id: existing.analytics_id })
          .update({
            ...analyticsData,
            updated_at: new Date()
          })
          .returning('*');

        return updated;
      } else {
        // Create new record
        const [created] = await this.db('user_analytics').insert(analyticsData).returning('*');
        return created;
      }
    } catch (error) {
      logger.error('Error calculating user analytics:', error);
      throw error;
    }
  }

  /**
   * Calculate engagement score
   * @param {Object} eventStats - Event statistics
   * @param {Object} sessionStats - Session statistics
   * @returns {number} Engagement score
   */
  calculateEngagementScore(eventStats, sessionStats) {
    const eventsPerSession = eventStats.total_sessions > 0 ? eventStats.total_events / eventStats.total_sessions : 0;
    const avgSessionDuration = parseFloat(sessionStats.avg_session_duration) || 0;
    const bounceRate = parseFloat(sessionStats.bounce_rate) || 0;
    const activeDaysRatio = eventStats.active_days > 0 ? 1 : 0;

    // Simple engagement score calculation (0-100)
    let score = 0;
    score += Math.min(eventsPerSession * 10, 30); // Max 30 points for events per session
    score += Math.min(avgSessionDuration / 60 * 20, 30); // Max 30 points for session duration
    score += Math.max(0, 30 - (bounceRate * 30)); // Max 30 points for low bounce rate
    score += activeDaysRatio * 10; // Max 10 points for active days

    return Math.min(score, 100);
  }

  /**
   * Get user-specific metrics based on user type
   * @param {string} userId - User ID
   * @param {string} userType - User type
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @returns {Promise<Object>} User-specific metrics
   */
  async getUserSpecificMetrics(userId, userType, startDate, endDate) {
    try {
      switch (userType) {
        case 'customer':
          return await this.getCustomerMetrics(userId, startDate, endDate);
        case 'restaurant':
          return await this.getRestaurantMetrics(userId, startDate, endDate);
        case 'partner':
          return await this.getPartnerMetrics(userId, startDate, endDate);
        default:
          return {};
      }
    } catch (error) {
      logger.error('Error getting user-specific metrics:', error);
      return {};
    }
  }

  /**
   * Get customer-specific metrics
   * @param {string} customerId - Customer ID
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @returns {Promise<Object>} Customer metrics
   */
  async getCustomerMetrics(customerId, startDate, endDate) {
    try {
      // This would typically query orders, payments, etc.
      // For now, return placeholder data
      return {
        total_orders: 0,
        total_spent: 0,
        avg_order_value: 0,
        order_frequency: 0,
        favorite_categories: [],
        preferred_restaurants: []
      };
    } catch (error) {
      logger.error('Error getting customer metrics:', error);
      return {};
    }
  }

  /**
   * Get restaurant-specific metrics
   * @param {string} restaurantId - Restaurant ID
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @returns {Promise<Object>} Restaurant metrics
   */
  async getRestaurantMetrics(restaurantId, startDate, endDate) {
    try {
      // This would typically query orders, reviews, etc.
      // For now, return placeholder data
      return {
        total_orders_received: 0,
        total_revenue: 0,
        avg_rating: 0,
        total_reviews: 0,
        menu_popularity_score: 0,
        order_completion_rate: 0
      };
    } catch (error) {
      logger.error('Error getting restaurant metrics:', error);
      return {};
    }
  }

  /**
   * Get partner-specific metrics
   * @param {string} partnerId - Partner ID
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @returns {Promise<Object>} Partner metrics
   */
  async getPartnerMetrics(partnerId, startDate, endDate) {
    try {
      // This would typically query assignments, tracking, etc.
      // For now, return placeholder data
      return {
        total_deliveries: 0,
        total_earnings: 0,
        avg_delivery_time: 0,
        on_time_delivery_rate: 0,
        partner_rating: 0,
        utilization_rate: 0
      };
    } catch (error) {
      logger.error('Error getting partner metrics:', error);
      return {};
    }
  }

  /**
   * Get real-time analytics
   * @param {Object} filters - Filters
   * @returns {Promise<Object>} Real-time analytics
   */
  async getRealTimeAnalytics(filters = {}) {
    try {
      const { time_window_minutes = 5 } = filters;
      
      const cutoffTime = moment().subtract(time_window_minutes, 'minutes').toDate();

      const events = await this.db('analytics_events')
        .where('event_timestamp', '>=', cutoffTime)
        .select('*')
        .orderBy('event_timestamp', 'desc');

      const stats = {
        total_events: events.length,
        unique_users: new Set(events.map(e => e.user_id)).size,
        unique_sessions: new Set(events.map(e => e.session_id)).size,
        events_per_minute: events.length / time_window_minutes,
        recent_events: events.slice(0, 10)
      };

      return {
        success: true,
        message: 'Real-time analytics retrieved',
        data: stats
      };
    } catch (error) {
      logger.error('Error getting real-time analytics:', error);
      throw error;
    }
  }

  /**
   * Process analytics events batch
   * @param {Array} events - Events to process
   * @returns {Promise<Object>} Processing results
   */
  async processEventsBatch(events) {
    try {
      const processedEvents = [];
      const failedEvents = [];

      for (const event of events) {
        try {
          // Validate event
          if (!event.event_name || !event.event_category || !event.event_type) {
            throw new Error('Missing required event fields');
          }

          // Process event (enrichment, validation, etc.)
          const processedEvent = await this.processEvent(event);
          processedEvents.push(processedEvent);
        } catch (error) {
          failedEvents.push({
            event_id: event.event_id || 'unknown',
            error: error.message
          });
        }
      }

      logger.info('Analytics events batch processed', {
        total_events: events.length,
        processed: processedEvents.length,
        failed: failedEvents.length
      });

      return {
        success: true,
        processed_events: processedEvents,
        failed_events: failedEvents
      };
    } catch (error) {
      logger.error('Error processing events batch:', error);
      throw error;
    }
  }

  /**
   * Process individual event
   * @param {Object} event - Event to process
   * @returns {Promise<Object>} Processed event
   */
  async processEvent(event) {
    try {
      // Add enrichment
      const enrichedEvent = {
        ...event,
        processed: true,
        processed_at: new Date(),
        processing_status: 'processed'
      };

      // Update database
      await this.db('analytics_events')
        .where({ event_id: event.event_id })
        .update(enrichedEvent);

      return enrichedEvent;
    } catch (error) {
      logger.error('Error processing event:', error);
      throw error;
    }
  }

  /**
   * Clean up old analytics data
   * @param {number} retentionDays - Retention period in days
   * @returns {Promise<number>} Number of deleted records
   */
  async cleanupOldData(retentionDays = 365) {
    try {
      const cutoffDate = moment().subtract(retentionDays, 'days').toDate();

      const result = await this.db('analytics_events')
        .where('event_timestamp', '<', cutoffDate)
        .del();

      logger.info('Old analytics data cleaned up', {
        retention_days: retentionDays,
        cutoff_date: cutoffDate,
        deleted_count: result
      });

      return result;
    } catch (error) {
      logger.error('Error cleaning up old analytics data:', error);
      throw error;
    }
  }
}

module.exports = AnalyticsService;
