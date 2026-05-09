const { getDB } = require('../database/connection');
const logger = require('../utils/logger');
const { v4: uuidv4 } = require('uuid');

class DeliveryTracking {
  constructor() {
    this.db = getDB();
  }

  /**
   * Create a new tracking record
   * @param {Object} trackingData - Tracking data
   * @returns {Promise<Object>} Created tracking record
   */
  async create(trackingData) {
    try {
      const newTracking = {
        tracking_id: uuidv4(),
        assignment_id: trackingData.assignment_id,
        partner_id: trackingData.partner_id,
        order_id: trackingData.order_id,
        latitude: trackingData.latitude,
        longitude: trackingData.longitude,
        accuracy: trackingData.accuracy,
        altitude: trackingData.altitude,
        speed: trackingData.speed,
        heading: trackingData.heading,
        location_type: trackingData.location_type,
        address: trackingData.address,
        landmark: trackingData.landmark,
        area: trackingData.area,
        city: trackingData.city,
        state: trackingData.state,
        postal_code: trackingData.postal_code,
        device_type: trackingData.device_type || 'mobile',
        device_id: trackingData.device_id,
        app_version: trackingData.app_version,
        os_version: trackingData.os_version,
        battery_level: trackingData.battery_level,
        is_charging: trackingData.is_charging || false,
        network_type: trackingData.network_type,
        signal_strength: trackingData.signal_strength,
        distance_from_previous: trackingData.distance_from_previous,
        time_from_previous: trackingData.time_from_previous,
        speed_between_points: trackingData.speed_between_points,
        is_moving: trackingData.is_moving || false,
        is_stopped: trackingData.is_stopped || false,
        stop_duration_seconds: trackingData.stop_duration_seconds,
        distance_to_pickup: trackingData.distance_to_pickup,
        distance_to_delivery: trackingData.distance_to_delivery,
        estimated_time_to_pickup: trackingData.estimated_time_to_pickup,
        estimated_time_to_delivery: trackingData.estimated_time_to_delivery,
        route_deviation_km: trackingData.route_deviation_km || 0,
        is_on_route: trackingData.is_on_route !== false,
        temperature: trackingData.temperature,
        humidity: trackingData.humidity,
        weather_condition_id: trackingData.weather_condition_id,
        weather_description: trackingData.weather_description,
        visibility_km: trackingData.visibility_km,
        wind_speed_kmh: trackingData.wind_speed_kmh,
        wind_direction_degrees: trackingData.wind_direction_degrees,
        traffic_level: trackingData.traffic_level,
        traffic_condition: trackingData.traffic_condition,
        average_speed_kmh: trackingData.average_speed_kmh,
        congestion_factor: trackingData.congestion_factor,
        estimated_delay_minutes: trackingData.estimated_delay_minutes,
        event_type: trackingData.event_type || 'location_update',
        event_description: trackingData.event_description,
        event_data: trackingData.event_data || {},
        is_valid_location: trackingData.is_valid_location !== false,
        validation_status: trackingData.validation_status || 'valid',
        validation_notes: trackingData.validation_notes,
        confidence_score: trackingData.confidence_score || 1.0,
        share_with_customer: trackingData.share_with_customer !== false,
        share_with_restaurant: trackingData.share_with_restaurant !== false,
        is_anonymous: trackingData.is_anonymous || false,
        tracking_metadata: trackingData.tracking_metadata || {},
        sensor_data: trackingData.sensor_data || {},
        additional_attributes: trackingData.additional_attributes || {}
      };

      const [tracking] = await this.db('delivery_tracking').insert(newTracking).returning('*');
      
      logger.debug('Tracking record created', {
        tracking_id: tracking.tracking_id,
        assignment_id: tracking.assignment_id,
        latitude: tracking.latitude,
        longitude: tracking.longitude,
        event_type: tracking.event_type
      });

      return tracking;
    } catch (error) {
      logger.error('Error creating tracking record:', error);
      throw error;
    }
  }

  /**
   * Find tracking records by assignment ID
   * @param {string} assignmentId - Assignment ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Tracking records
   */
  async findByAssignmentId(assignmentId, options = {}) {
    try {
      const { limit = 1000, page = 1, sortBy = 'recorded_at', sortOrder = 'asc' } = options;

      const validSortFields = ['recorded_at', 'created_at', 'latitude', 'longitude', 'event_type'];
      const sortField = validSortFields.includes(sortBy) ? sortBy : 'recorded_at';
      const sortDirection = sortOrder === 'desc' ? 'desc' : 'asc';

      const tracking = await this.db('delivery_tracking')
        .where({ assignment_id: assignmentId })
        .select('*')
        .orderBy(sortField, sortDirection)
        .limit(limit)
        .offset((page - 1) * limit);

      return tracking;
    } catch (error) {
      logger.error('Error finding tracking by assignment ID:', error);
      throw error;
    }
  }

  /**
   * Find tracking records by partner ID
   * @param {string} partnerId - Partner ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Tracking records
   */
  async findByPartnerId(partnerId, options = {}) {
    try {
      const { limit = 1000, page = 1, date_from, date_to, sortBy = 'recorded_at', sortOrder = 'desc' } = options;

      let query = this.db('delivery_tracking').where({ partner_id: partnerId });

      if (date_from) {
        query = query.where('recorded_at', '>=', date_from);
      }

      if (date_to) {
        query = query.where('recorded_at', '<=', date_to);
      }

      const validSortFields = ['recorded_at', 'created_at', 'latitude', 'longitude', 'event_type'];
      const sortField = validSortFields.includes(sortBy) ? sortBy : 'recorded_at';
      const sortDirection = sortOrder === 'desc' ? 'desc' : 'asc';

      const tracking = await query
        .select('*')
        .orderBy(sortField, sortDirection)
        .limit(limit)
        .offset((page - 1) * limit);

      return tracking;
    } catch (error) {
      logger.error('Error finding tracking by partner ID:', error);
      throw error;
    }
  }

  /**
   * Find tracking records by order ID
   * @param {string} orderId - Order ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Tracking records
   */
  async findByOrderId(orderId, options = {}) {
    try {
      const { limit = 1000, page = 1, sortBy = 'recorded_at', sortOrder = 'asc' } = options;

      const validSortFields = ['recorded_at', 'created_at', 'latitude', 'longitude', 'event_type'];
      const sortField = validSortFields.includes(sortBy) ? sortBy : 'recorded_at';
      const sortDirection = sortOrder === 'asc' ? 'asc' : 'desc';

      const tracking = await this.db('delivery_tracking')
        .where({ order_id: orderId })
        .select('*')
        .orderBy(sortField, sortDirection)
        .limit(limit)
        .offset((page - 1) * limit);

      return tracking;
    } catch (error) {
      logger.error('Error finding tracking by order ID:', error);
      throw error;
    }
  }

  /**
   * Get latest tracking record for assignment
   * @param {string} assignmentId - Assignment ID
   * @returns {Promise<Object|null>} Latest tracking record
   */
  async getLatestByAssignmentId(assignmentId) {
    try {
      const tracking = await this.db('delivery_tracking')
        .where({ assignment_id: assignmentId })
        .orderBy('recorded_at', 'desc')
        .first();

      return tracking || null;
    } catch (error) {
      logger.error('Error getting latest tracking by assignment ID:', error);
      throw error;
    }
  }

  /**
   * Get latest tracking record for partner
   * @param {string} partnerId - Partner ID
   * @returns {Promise<Object|null>} Latest tracking record
   */
  async getLatestByPartnerId(partnerId) {
    try {
      const tracking = await this.db('delivery_tracking')
        .where({ partner_id: partnerId })
        .orderBy('recorded_at', 'desc')
        .first();

      return tracking || null;
    } catch (error) {
      logger.error('Error getting latest tracking by partner ID:', error);
      throw error;
    }
  }

  /**
   * Get tracking records within a time range
   * @param {string} assignmentId - Assignment ID
   * @param {Date} startTime - Start time
   * @param {Date} endTime - End time
   * @returns {Promise<Array>} Tracking records
   */
  async getByTimeRange(assignmentId, startTime, endTime) {
    try {
      const tracking = await this.db('delivery_tracking')
        .where({ assignment_id: assignmentId })
        .where('recorded_at', '>=', startTime)
        .where('recorded_at', '<=', endTime)
        .orderBy('recorded_at', 'asc');

      return tracking;
    } catch (error) {
      logger.error('Error getting tracking by time range:', error);
      throw error;
    }
  }

  /**
   * Get tracking records by event type
   * @param {string} assignmentId - Assignment ID
   * @param {string} eventType - Event type
   * @returns {Promise<Array>} Tracking records
   */
  async getByEventType(assignmentId, eventType) {
    try {
      const tracking = await this.db('delivery_tracking')
        .where({ assignment_id: assignmentId, event_type: eventType })
        .orderBy('recorded_at', 'asc');

      return tracking;
    } catch (error) {
      logger.error('Error getting tracking by event type:', error);
      throw error;
    }
  }

  /**
   * Get tracking statistics
   * @param {Object} filters - Filters
   * @returns {Promise<Object>} Statistics
   */
  async getStatistics(filters = {}) {
    try {
      const { assignment_id, partner_id, order_id, date_from, date_to, event_type } = filters;

      let query = this.db('delivery_tracking');

      if (assignment_id) {
        query = query.where('assignment_id', assignment_id);
      }

      if (partner_id) {
        query = query.where('partner_id', partner_id);
      }

      if (order_id) {
        query = query.where('order_id', order_id);
      }

      if (date_from) {
        query = query.where('recorded_at', '>=', date_from);
      }

      if (date_to) {
        query = query.where('recorded_at', '<=', date_to);
      }

      if (event_type) {
        query = query.where('event_type', event_type);
      }

      const stats = await query
        .select(
          this.db.raw('COUNT(*) as total_records'),
          this.db.raw('AVG(accuracy) as average_accuracy'),
          this.db.raw('AVG(speed) as average_speed'),
          this.db.raw('AVG(battery_level) as average_battery_level'),
          this.db.raw('AVG(confidence_score) as average_confidence'),
          this.db.raw('SUM(CASE WHEN is_valid_location = true THEN 1 ELSE 0 END) as valid_locations'),
          this.db.raw('SUM(CASE WHEN is_moving = true THEN 1 ELSE 0 END) as moving_records'),
          this.db.raw('SUM(CASE WHEN is_stopped = true THEN 1 ELSE 0 END) as stopped_records'),
          this.db.raw('AVG(traffic_level) as average_traffic_level'),
          this.db.raw('AVG(distance_from_previous) as average_distance_between_points')
        )
        .first();

      // Get event type breakdown
      const eventBreakdown = await query.clone()
        .select('event_type', this.db.raw('COUNT(*) as count'))
        .groupBy('event_type')
        .orderBy('count', 'desc');

      // Get location type breakdown
      const locationTypeBreakdown = await query.clone()
        .select('location_type', this.db.raw('COUNT(*) as count'))
        .whereNotNull('location_type')
        .groupBy('location_type')
        .orderBy('count', 'desc');

      // Get device type breakdown
      const deviceTypeBreakdown = await query.clone()
        .select('device_type', this.db.raw('COUNT(*) as count'))
        .groupBy('device_type')
        .orderBy('count', 'desc');

      return {
        ...stats,
        total_records: parseInt(stats.total_records) || 0,
        average_accuracy: parseFloat(stats.average_accuracy) || 0,
        average_speed: parseFloat(stats.average_speed) || 0,
        average_battery_level: parseFloat(stats.average_battery_level) || 0,
        average_confidence: parseFloat(stats.average_confidence) || 0,
        valid_locations: parseInt(stats.valid_locations) || 0,
        moving_records: parseInt(stats.moving_records) || 0,
        stopped_records: parseInt(stats.stopped_records) || 0,
        average_traffic_level: parseFloat(stats.average_traffic_level) || 0,
        average_distance_between_points: parseFloat(stats.average_distance_between_points) || 0,
        location_validity_rate: stats.total_records > 0 ? 
          ((parseInt(stats.valid_locations) / parseInt(stats.total_records)) * 100).toFixed(2) : 0,
        event_breakdown: eventBreakdown,
        location_type_breakdown: locationTypeBreakdown,
        device_type_breakdown: deviceTypeBreakdown
      };
    } catch (error) {
      logger.error('Error getting tracking statistics:', error);
      throw error;
    }
  }

  /**
   * Get tracking route for assignment
   * @param {string} assignmentId - Assignment ID
   * @returns {Promise<Array>} Route coordinates
   */
  async getRoute(assignmentId) {
    try {
      const tracking = await this.db('delivery_tracking')
        .where({ assignment_id: assignmentId })
        .where('is_valid_location', true)
        .orderBy('recorded_at', 'asc')
        .select('latitude', 'longitude', 'recorded_at', 'event_type', 'location_type');

      return tracking;
    } catch (error) {
      logger.error('Error getting tracking route:', error);
      throw error;
    }
  }

  /**
   * Get tracking events for assignment
   * @param {string} assignmentId - Assignment ID
   * @returns {Promise<Array>} Tracking events
   */
  async getEvents(assignmentId) {
    try {
      const events = await this.db('delivery_tracking')
        .where({ assignment_id: assignmentId })
        .whereNotNull('event_type')
        .orderBy('recorded_at', 'asc')
        .select('event_type', 'event_description', 'event_data', 'recorded_at');

      return events;
    } catch (error) {
      logger.error('Error getting tracking events:', error);
      throw error;
    }
  }

  /**
   * Clean up old tracking records
   * @param {number} daysToKeep - Number of days to keep records
   * @returns {Promise<number>} Number of deleted records
   */
  async cleanupOldRecords(daysToKeep = 30) {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

      const result = await this.db('delivery_tracking')
        .where('recorded_at', '<', cutoffDate)
        .del();

      logger.info('Old tracking records cleaned up', {
        days_to_keep: daysToKeep,
        cutoff_date: cutoffDate,
        deleted_count: result
      });

      return result;
    } catch (error) {
      logger.error('Error cleaning up old tracking records:', error);
      throw error;
    }
  }

  /**
   * Validate tracking location
   * @param {Object} locationData - Location data to validate
   * @returns {Promise<Object>} Validation result
   */
  async validateLocation(locationData) {
    try {
      const validation = {
        is_valid: true,
        confidence_score: 1.0,
        validation_status: 'valid',
        validation_notes: null
      };

      // Check if coordinates are valid
      if (!locationData.latitude || !locationData.longitude) {
        validation.is_valid = false;
        validation.confidence_score = 0.0;
        validation.validation_status = 'invalid';
        validation.validation_notes = 'Missing coordinates';
        return validation;
      }

      // Check coordinate ranges
      if (locationData.latitude < -90 || locationData.latitude > 90 ||
          locationData.longitude < -180 || locationData.longitude > 180) {
        validation.is_valid = false;
        validation.confidence_score = 0.0;
        validation.validation_status = 'invalid';
        validation.validation_notes = 'Coordinates out of range';
        return validation;
      }

      // Check accuracy if available
      if (locationData.accuracy && locationData.accuracy > 100) {
        validation.is_valid = false;
        validation.confidence_score = 0.3;
        validation.validation_status = 'suspicious';
        validation.validation_notes = 'Low accuracy';
        return validation;
      }

      // Check speed if available
      if (locationData.speed && locationData.speed > 200) {
        validation.is_valid = false;
        validation.confidence_score = 0.2;
        validation.validation_status = 'suspicious';
        validation.validation_notes = 'Unrealistic speed';
        return validation;
      }

      // Check for impossible movements (if previous location is available)
      if (locationData.previous_latitude && locationData.previous_longitude &&
          locationData.previous_time && locationData.current_time) {
        const distance = this.calculateDistance(
          locationData.previous_latitude,
          locationData.previous_longitude,
          locationData.latitude,
          locationData.longitude
        );
        
        const timeDiff = (new Date(locationData.current_time) - new Date(locationData.previous_time)) / 1000; // seconds
        
        if (timeDiff > 0) {
          const speed = (distance / timeDiff) * 3.6; // km/h
          
          if (speed > 200) {
            validation.is_valid = false;
            validation.confidence_score = 0.1;
            validation.validation_status = 'suspicious';
            validation.validation_notes = 'Impossible movement speed';
            return validation;
          }
        }
      }

      return validation;
    } catch (error) {
      logger.error('Error validating tracking location:', error);
      throw error;
    }
  }

  /**
   * Calculate distance between two points
   * @param {number} lat1 - Latitude 1
   * @param {number} lon1 - Longitude 1
   * @param {number} lat2 - Latitude 2
   * @param {number} lon2 - Longitude 2
   * @returns {number} Distance in kilometers
   */
  calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; // Earth's radius in kilometers
    const dLat = this.toRadians(lat2 - lat1);
    const dLon = this.toRadians(lon2 - lon1);
    
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(this.toRadians(lat1)) * Math.cos(this.toRadians(lat2)) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    
    return R * c;
  }

  /**
   * Convert degrees to radians
   * @param {number} degrees - Degrees
   * @returns {number} Radians
   */
  toRadians(degrees) {
    return degrees * (Math.PI / 180);
  }

  /**
   * Get tracking summary for assignment
   * @param {string} assignmentId - Assignment ID
   * @returns {Promise<Object>} Tracking summary
   */
  async getTrackingSummary(assignmentId) {
    try {
      const tracking = await this.db('delivery_tracking')
        .where({ assignment_id: assignmentId })
        .orderBy('recorded_at', 'asc');

      if (tracking.length === 0) {
        return {
          total_points: 0,
          total_distance_km: 0,
          average_speed_kmh: 0,
          max_speed_kmh: 0,
          duration_minutes: 0,
          start_time: null,
          end_time: null,
          events: []
        };
      }

      const startTime = tracking[0].recorded_at;
      const endTime = tracking[tracking.length - 1].recorded_at;
      const durationMinutes = (new Date(endTime) - new Date(startTime)) / (1000 * 60);

      let totalDistance = 0;
      let maxSpeed = 0;
      let speedSum = 0;
      let speedCount = 0;

      for (let i = 1; i < tracking.length; i++) {
        const prev = tracking[i - 1];
        const curr = tracking[i];

        // Calculate distance
        const distance = this.calculateDistance(
          prev.latitude,
          prev.longitude,
          curr.latitude,
          curr.longitude
        );
        totalDistance += distance;

        // Calculate speed if available
        if (curr.speed) {
          maxSpeed = Math.max(maxSpeed, curr.speed);
          speedSum += curr.speed;
          speedCount++;
        }
      }

      const avgSpeed = speedCount > 0 ? speedSum / speedCount : 0;

      // Get events
      const events = tracking
        .filter(t => t.event_type && t.event_type !== 'location_update')
        .map(t => ({
          event_type: t.event_type,
          event_description: t.event_description,
          recorded_at: t.recorded_at
        }));

      return {
        total_points: tracking.length,
        total_distance_km: totalDistance,
        average_speed_kmh: avgSpeed,
        max_speed_kmh: maxSpeed,
        duration_minutes: durationMinutes,
        start_time: startTime,
        end_time: endTime,
        events
      };
    } catch (error) {
      logger.error('Error getting tracking summary:', error);
      throw error;
    }
  }
}

module.exports = DeliveryTracking;
