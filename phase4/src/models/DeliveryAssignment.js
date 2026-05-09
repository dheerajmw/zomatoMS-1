const { getDB } = require('../database/connection');
const logger = require('../utils/logger');
const { v4: uuidv4 } = require('uuid');

class DeliveryAssignment {
  constructor() {
    this.db = getDB();
  }

  /**
   * Create a new delivery assignment
   * @param {Object} assignmentData - Assignment data
   * @returns {Promise<Object>} Created assignment
   */
  async create(assignmentData) {
    try {
      const newAssignment = {
        assignment_id: uuidv4(),
        order_id: assignmentData.order_id,
        partner_id: assignmentData.partner_id,
        restaurant_id: assignmentData.restaurant_id,
        status: 'assigned',
        pickup_latitude: assignmentData.pickup_latitude,
        pickup_longitude: assignmentData.pickup_longitude,
        delivery_latitude: assignmentData.delivery_latitude,
        delivery_longitude: assignmentData.delivery_longitude,
        pickup_instructions: assignmentData.pickup_instructions,
        delivery_instructions: assignmentData.delivery_instructions,
        contact_phone: assignmentData.contact_phone,
        customer_name: assignmentData.customer_name,
        delivery_fee: assignmentData.delivery_fee || 0,
        platform_fee: assignmentData.platform_fee || 0,
        partner_commission: assignmentData.partner_commission || 0,
        estimated_distance_km: assignmentData.estimated_distance_km,
        estimated_duration_minutes: assignmentData.estimated_duration_minutes,
        assignment_metadata: assignmentData.assignment_metadata || {}
      };

      const [assignment] = await this.db('delivery_assignments').insert(newAssignment).returning('*');
      
      logger.info('Delivery assignment created', {
        assignment_id: assignment.assignment_id,
        order_id: assignment.order_id,
        partner_id: assignment.partner_id,
        status: assignment.status
      });

      return assignment;
    } catch (error) {
      logger.error('Error creating delivery assignment:', error);
      throw error;
    }
  }

  /**
   * Find assignment by ID
   * @param {string} assignmentId - Assignment ID
   * @returns {Promise<Object|null>} Assignment data or null
   */
  async findById(assignmentId) {
    try {
      const assignment = await this.db('delivery_assignments')
        .where({ assignment_id: assignmentId })
        .first();

      return assignment || null;
    } catch (error) {
      logger.error('Error finding assignment by ID:', error);
      throw error;
    }
  }

  /**
   * Find assignments by order ID
   * @param {string} orderId - Order ID
   * @returns {Promise<Array>} Assignments
   */
  async findByOrderId(orderId) {
    try {
      const assignments = await this.db('delivery_assignments')
        .where({ order_id: orderId })
        .orderBy('created_at', 'desc');

      return assignments;
    } catch (error) {
      logger.error('Error finding assignments by order ID:', error);
      throw error;
    }
  }

  /**
   * Find assignments by partner ID
   * @param {string} partnerId - Partner ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Assignments
   */
  async findByPartnerId(partnerId, options = {}) {
    try {
      const { status, limit = 20, page = 1, sortBy = 'created_at', sortOrder = 'desc' } = options;

      let query = this.db('delivery_assignments').where({ partner_id: partnerId });

      if (status) {
        if (Array.isArray(status)) {
          query = query.whereIn('status', status);
        } else {
          query = query.where({ status });
        }
      }

      const validSortFields = ['created_at', 'updated_at', 'assigned_at', 'delivered_at'];
      const sortField = validSortFields.includes(sortBy) ? sortBy : 'created_at';
      const sortDirection = sortOrder === 'asc' ? 'asc' : 'desc';

      const assignments = await query
        .orderBy(sortField, sortDirection)
        .limit(limit)
        .offset((page - 1) * limit);

      return assignments;
    } catch (error) {
      logger.error('Error finding assignments by partner ID:', error);
      throw error;
    }
  }

  /**
   * Update assignment status
   * @param {string} assignmentId - Assignment ID
   * @param {string} newStatus - New status
   * @param {Object} metadata - Update metadata
   * @returns {Promise<Object>} Updated assignment
   */
  async updateStatus(assignmentId, newStatus, metadata = {}) {
    try {
      const updateData = {
        status: newStatus,
        updated_at: new Date()
      };

      // Add status-specific timestamps and data
      const now = new Date();
      switch (newStatus) {
        case 'accepted':
          updateData.accepted_at = now;
          break;
        case 'en_route_to_restaurant':
          updateData.en_route_to_restaurant_at = now;
          break;
        case 'at_restaurant':
          updateData.at_restaurant_at = now;
          break;
        case 'picked_up':
          updateData.picked_up_at = now;
          break;
        case 'en_route_to_customer':
          updateData.en_route_to_customer_at = now;
          break;
        case 'at_customer':
          updateData.at_customer_at = now;
          break;
        case 'delivered':
          updateData.delivered_at = now;
          break;
        case 'failed':
          updateData.failed_at = now;
          updateData.failure_reason = metadata.reason;
          break;
        case 'cancelled':
          updateData.cancelled_at = now;
          updateData.cancellation_reason = metadata.reason;
          updateData.cancelled_by = metadata.cancelled_by;
          break;
      }

      // Update location if provided
      if (metadata.latitude && metadata.longitude) {
        updateData.current_latitude = metadata.latitude;
        updateData.current_longitude = metadata.longitude;
        updateData.location_updated_at = now;
      }

      // Update route coordinates if provided
      if (metadata.route_coordinates) {
        updateData.route_coordinates = metadata.route_coordinates;
      }

      // Update financial data if provided
      if (metadata.tip_amount !== undefined) {
        updateData.tip_amount = metadata.tip_amount;
        updateData.total_earnings = (updateData.delivery_fee || 0) + (metadata.tip_amount || 0);
      }

      const [assignment] = await this.db('delivery_assignments')
        .where({ assignment_id: assignmentId })
        .update(updateData)
        .returning('*');

      if (!assignment) {
        throw new Error('Assignment not found');
      }

      logger.info('Assignment status updated', {
        assignment_id: assignmentId,
        new_status: newStatus,
        metadata
      });

      return assignment;
    } catch (error) {
      logger.error('Error updating assignment status:', error);
      throw error;
    }
  }

  /**
   * Update assignment location
   * @param {string} assignmentId - Assignment ID
   * @param {Object} locationData - Location data
   * @returns {Promise<Object>} Updated assignment
   */
  async updateLocation(assignmentId, locationData) {
    try {
      const updateData = {
        current_latitude: locationData.latitude,
        current_longitude: locationData.longitude,
        location_updated_at: new Date(),
        updated_at: new Date()
      };

      // Update route coordinates if provided
      if (locationData.route_coordinates) {
        updateData.route_coordinates = locationData.route_coordinates;
      }

      // Calculate distance if previous location exists
      if (locationData.previous_latitude && locationData.previous_longitude) {
        const distance = this.calculateDistance(
          locationData.previous_latitude,
          locationData.previous_longitude,
          locationData.latitude,
          locationData.longitude
        );
        updateData.total_distance_km = this.db.raw('COALESCE(total_distance_km, 0) + ?', [distance]);
      }

      const [assignment] = await this.db('delivery_assignments')
        .where({ assignment_id: assignmentId })
        .update(updateData)
        .returning('*');

      if (!assignment) {
        throw new Error('Assignment not found');
      }

      return assignment;
    } catch (error) {
      logger.error('Error updating assignment location:', error);
      throw error;
    }
  }

  /**
   * Complete assignment with rating and feedback
   * @param {string} assignmentId - Assignment ID
   * @param {Object} completionData - Completion data
   * @returns {Promise<Object>} Updated assignment
   */
  async completeAssignment(assignmentId, completionData) {
    try {
      const { delivery_rating, delivery_feedback, tip_amount, actual_duration_minutes } = completionData;

      const updateData = {
        status: 'delivered',
        delivered_at: new Date(),
        updated_at: new Date()
      };

      if (delivery_rating !== undefined) {
        updateData.delivery_rating = delivery_rating;
      }

      if (delivery_feedback) {
        updateData.delivery_feedback = delivery_feedback;
      }

      if (tip_amount !== undefined) {
        updateData.tip_amount = tip_amount;
        updateData.total_earnings = this.db.raw('delivery_fee + ?', [tip_amount]);
      }

      if (actual_duration_minutes !== undefined) {
        updateData.actual_duration_minutes = actual_duration_minutes;
      }

      const [assignment] = await this.db('delivery_assignments')
        .where({ assignment_id: assignmentId })
        .update(updateData)
        .returning('*');

      if (!assignment) {
        throw new Error('Assignment not found');
      }

      logger.info('Assignment completed', {
        assignment_id: assignmentId,
        rating: delivery_rating,
        tip_amount,
        duration: actual_duration_minutes
      });

      return assignment;
    } catch (error) {
      logger.error('Error completing assignment:', error);
      throw error;
    }
  }

  /**
   * Get active assignments for partner
   * @param {string} partnerId - Partner ID
   * @returns {Promise<Array>} Active assignments
   */
  async getActiveAssignments(partnerId) {
    try {
      const activeStatuses = ['accepted', 'en_route_to_restaurant', 'at_restaurant', 'picked_up', 'en_route_to_customer', 'at_customer'];
      
      const assignments = await this.db('delivery_assignments')
        .where({ partner_id: partnerId })
        .whereIn('status', activeStatuses)
        .orderBy('created_at', 'asc');

      return assignments;
    } catch (error) {
      logger.error('Error getting active assignments:', error);
      throw error;
    }
  }

  /**
   * Get assignment history
   * @param {Object} filters - Filters
   * @returns {Promise<Object>} Assignment history
   */
  async getAssignmentHistory(filters = {}) {
    try {
      const {
        partner_id,
        order_id,
        restaurant_id,
        status,
        date_from,
        date_to,
        page = 1,
        limit = 20,
        sort_by = 'created_at',
        sort_order = 'desc'
      } = filters;

      let query = this.db('delivery_assignments');

      // Apply filters
      if (partner_id) {
        query = query.where('partner_id', partner_id);
      }

      if (order_id) {
        query = query.where('order_id', order_id);
      }

      if (restaurant_id) {
        query = query.where('restaurant_id', restaurant_id);
      }

      if (status) {
        if (Array.isArray(status)) {
          query = query.whereIn('status', status);
        } else {
          query = query.where({ status });
        }
      }

      if (date_from) {
        query = query.where('created_at', '>=', date_from);
      }

      if (date_to) {
        query = query.where('created_at', '<=', date_to);
      }

      // Get total count
      const totalQuery = query.clone().clearSelect().clearOrder().count('* as total');
      const [{ total }] = await totalQuery;

      // Apply sorting and pagination
      const validSortFields = ['created_at', 'updated_at', 'assigned_at', 'delivered_at'];
      const sortField = validSortFields.includes(sort_by) ? sortBy : 'created_at';
      const sortDirection = sort_order === 'asc' ? 'asc' : 'desc';

      const assignments = await query
        .select('*')
        .orderBy(sortField, sortDirection)
        .limit(limit)
        .offset((page - 1) * limit);

      return {
        assignments,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: parseInt(total),
          totalPages: Math.ceil(total / limit)
        }
      };
    } catch (error) {
      logger.error('Error getting assignment history:', error);
      throw error;
    }
  }

  /**
   * Get assignment statistics
   * @param {Object} filters - Filters
   * @returns {Promise<Object>} Statistics
   */
  async getStatistics(filters = {}) {
    try {
      const { partner_id, restaurant_id, date_from, date_to, status } = filters;

      let query = this.db('delivery_assignments');

      if (partner_id) {
        query = query.where('partner_id', partner_id);
      }

      if (restaurant_id) {
        query = query.where('restaurant_id', restaurant_id);
      }

      if (date_from) {
        query = query.where('created_at', '>=', date_from);
      }

      if (date_to) {
        query = query.where('created_at', '<=', date_to);
      }

      if (status) {
        if (Array.isArray(status)) {
          query = query.whereIn('status', status);
        } else {
          query = query.where({ status });
        }
      }

      const stats = await query
        .select(
          this.db.raw('COUNT(*) as total_assignments'),
          this.db.raw('SUM(delivery_fee) as total_fees'),
          this.db.raw('SUM(tip_amount) as total_tips'),
          this.db.raw('SUM(total_earnings) as total_earnings'),
          this.db.raw('AVG(delivery_rating) as average_rating'),
          this.db.raw('AVG(estimated_duration_minutes) as average_estimated_duration'),
          this.db.raw('AVG(actual_duration_minutes) as average_actual_duration'),
          this.db.raw('SUM(total_distance_km) as total_distance'),
          this.db.raw('AVG(total_distance_km) as average_distance'),
          this.db.raw('SUM(CASE WHEN status = \'delivered\' THEN 1 ELSE 0 END) as delivered_assignments'),
          this.db.raw('SUM(CASE WHEN status = \'failed\' THEN 1 ELSE 0 END) as failed_assignments'),
          this.db.raw('SUM(CASE WHEN status = \'cancelled\' THEN 1 ELSE 0 END) as cancelled_assignments')
        )
        .first();

      // Get status breakdown
      const statusBreakdown = await query.clone()
        .select('status', this.db.raw('COUNT(*) as count'))
        .groupBy('status')
        .orderBy('count', 'desc');

      return {
        ...stats,
        total_assignments: parseInt(stats.total_assignments) || 0,
        total_fees: parseFloat(stats.total_fees) || 0,
        total_tips: parseFloat(stats.total_tips) || 0,
        total_earnings: parseFloat(stats.total_earnings) || 0,
        average_rating: parseFloat(stats.average_rating) || 0,
        average_estimated_duration: parseFloat(stats.average_estimated_duration) || 0,
        average_actual_duration: parseFloat(stats.average_actual_duration) || 0,
        total_distance: parseFloat(stats.total_distance) || 0,
        average_distance: parseFloat(stats.average_distance) || 0,
        delivered_assignments: parseInt(stats.delivered_assignments) || 0,
        failed_assignments: parseInt(stats.failed_assignments) || 0,
        cancelled_assignments: parseInt(stats.cancelled_assignments) || 0,
        success_rate: stats.total_assignments > 0 ? 
          ((parseInt(stats.delivered_assignments) / parseInt(stats.total_assignments)) * 100).toFixed(2) : 0,
        status_breakdown: statusBreakdown
      };
    } catch (error) {
      logger.error('Error getting assignment statistics:', error);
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
   * Get assignments by status
   * @param {string} status - Status
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Assignments
   */
  async getByStatus(status, options = {}) {
    try {
      const { limit = 20, page = 1, sortBy = 'created_at', sortOrder = 'desc' } = options;

      const validSortFields = ['created_at', 'updated_at', 'assigned_at', 'delivered_at'];
      const sortField = validSortFields.includes(sortBy) ? sortBy : 'created_at';
      const sortDirection = sortOrder === 'asc' ? 'asc' : 'desc';

      const assignments = await this.db('delivery_assignments')
        .where({ status })
        .select('*')
        .orderBy(sortField, sortDirection)
        .limit(limit)
        .offset((page - 1) * limit);

      return assignments;
    } catch (error) {
      logger.error('Error getting assignments by status:', error);
      throw error;
    }
  }

  /**
   * Cancel assignment
   * @param {string} assignmentId - Assignment ID
   * @param {Object} cancellationData - Cancellation data
   * @returns {Promise<Object>} Updated assignment
   */
  async cancelAssignment(assignmentId, cancellationData) {
    try {
      const { reason, cancelled_by } = cancellationData;

      const [assignment] = await this.db('delivery_assignments')
        .where({ assignment_id: assignmentId })
        .update({
          status: 'cancelled',
          cancelled_at: new Date(),
          cancellation_reason: reason,
          cancelled_by,
          updated_at: new Date()
        })
        .returning('*');

      if (!assignment) {
        throw new Error('Assignment not found');
      }

      logger.info('Assignment cancelled', {
        assignment_id: assignmentId,
        cancelled_by,
        reason
      });

      return assignment;
    } catch (error) {
      logger.error('Error cancelling assignment:', error);
      throw error;
    }
  }

  /**
   * Mark assignment as failed
   * @param {string} assignmentId - Assignment ID
   * @param {Object} failureData - Failure data
   * @returns {Promise<Object>} Updated assignment
   */
  async markAsFailed(assignmentId, failureData) {
    try {
      const { reason, partner_notes } = failureData;

      const [assignment] = await this.db('delivery_assignments')
        .where({ assignment_id: assignmentId })
        .update({
          status: 'failed',
          failed_at: new Date(),
          failure_reason: reason,
          partner_notes,
          updated_at: new Date()
        })
        .returning('*');

      if (!assignment) {
        throw new Error('Assignment not found');
      }

      logger.info('Assignment marked as failed', {
        assignment_id: assignmentId,
        reason
      });

      return assignment;
    } catch (error) {
      logger.error('Error marking assignment as failed:', error);
      throw error;
    }
  }
}

module.exports = DeliveryAssignment;
