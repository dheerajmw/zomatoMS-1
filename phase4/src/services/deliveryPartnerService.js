const DeliveryPartner = require('../models/DeliveryPartner');
const DeliveryAssignment = require('../models/DeliveryAssignment');
const DeliveryTracking = require('../models/DeliveryTracking');
const logger = require('../utils/logger');
const { v4: uuidv4 } = require('uuid');
const jwt = require('jsonwebtoken');
const { Client } = require('@googlemaps/google-maps-services-js');

class DeliveryPartnerService {
  constructor() {
    this.partnerModel = new DeliveryPartner();
    this.assignmentModel = new DeliveryAssignment();
    this.trackingModel = new DeliveryTracking();
    this.mapsClient = new Client({});
  }

  /**
   * Register a new delivery partner
   * @param {Object} partnerData - Partner registration data
   * @returns {Promise<Object>} Registration result
   */
  async registerPartner(partnerData) {
    try {
      // Validate required fields
      this.validatePartnerRegistrationData(partnerData);

      // Check if email already exists
      const existingPartner = await this.partnerModel.findByEmail(partnerData.email);
      if (existingPartner) {
        throw new Error('Email already registered');
      }

      // Check if phone already exists
      const existingPhone = await this.partnerModel.findByPhone(partnerData.phone);
      if (existingPhone) {
        throw new Error('Phone number already registered');
      }

      // Create partner
      const partner = await this.partnerModel.create(partnerData);

      // Generate JWT token
      const token = this.generateToken(partner);

      logger.info('Delivery partner registered successfully', {
        partner_id: partner.partner_id,
        email: partner.email,
        phone: partner.phone
      });

      return {
        success: true,
        message: 'Partner registered successfully',
        data: {
          partner,
          token
        }
      };
    } catch (error) {
      logger.error('Partner registration failed:', error);
      throw error;
    }
  }

  /**
   * Authenticate delivery partner
   * @param {string} email - Email
   * @param {string} password - Password
   * @param {Object} deviceInfo - Device information
   * @returns {Promise<Object>} Authentication result
   */
  async authenticatePartner(email, password, deviceInfo = {}) {
    try {
      const partner = await this.partnerModel.verifyCredentials(email, password);
      
      if (!partner) {
        throw new Error('Invalid credentials');
      }

      // Update device info if provided
      if (deviceInfo.device_token) {
        await this.partnerModel.updateProfile(partner.partner_id, {
          device_token: deviceInfo.device_token,
          device_info: deviceInfo
        });
      }

      // Generate JWT token
      const token = this.generateToken(partner);

      logger.info('Partner authenticated successfully', {
        partner_id: partner.partner_id,
        email
      });

      return {
        success: true,
        message: 'Authentication successful',
        data: {
          partner,
          token
        }
      };
    } catch (error) {
      logger.error('Partner authentication failed:', error);
      throw error;
    }
  }

  /**
   * Update partner profile
   * @param {string} partnerId - Partner ID
   * @param {Object} updateData - Update data
   * @returns {Promise<Object>} Updated partner
   */
  async updateProfile(partnerId, updateData) {
    try {
      // Validate update data
      this.validateProfileUpdateData(updateData);

      // Check if email is being updated and already exists
      if (updateData.email) {
        const existingPartner = await this.partnerModel.findByEmail(updateData.email);
        if (existingPartner && existingPartner.partner_id !== partnerId) {
          throw new Error('Email already registered');
        }
      }

      // Check if phone is being updated and already exists
      if (updateData.phone) {
        const existingPhone = await this.partnerModel.findByPhone(updateData.phone);
        if (existingPhone && existingPhone.partner_id !== partnerId) {
          throw new Error('Phone number already registered');
        }
      }

      const partner = await this.partnerModel.updateProfile(partnerId, updateData);

      logger.info('Partner profile updated', {
        partner_id: partnerId
      });

      return {
        success: true,
        message: 'Profile updated successfully',
        data: partner
      };
    } catch (error) {
      logger.error('Profile update failed:', error);
      throw error;
    }
  }

  /**
   * Update partner availability status
   * @param {string} partnerId - Partner ID
   * @param {string} status - New status
   * @param {Object} locationData - Location data
   * @returns {Promise<Object>} Updated partner
   */
  async updateAvailability(partnerId, status, locationData = {}) {
    try {
      // Validate status
      const validStatuses = ['online', 'offline', 'busy', 'break'];
      if (!validStatuses.includes(status)) {
        throw new Error('Invalid availability status');
      }

      // Check if partner can go online
      if (status === 'online') {
        const partner = await this.partnerModel.findById(partnerId);
        if (!partner) {
          throw new Error('Partner not found');
        }

        if (partner.status !== 'active') {
          throw new Error('Partner must be active to go online');
        }

        if (partner.is_verified !== true) {
          throw new Error('Partner must be verified to go online');
        }
      }

      const partner = await this.partnerModel.updateAvailabilityStatus(partnerId, status, locationData);

      logger.info('Partner availability updated', {
        partner_id: partnerId,
        new_status: status
      });

      return {
        success: true,
        message: 'Availability updated successfully',
        data: partner
      };
    } catch (error) {
      logger.error('Availability update failed:', error);
      throw error;
    }
  }

  /**
   * Update partner location
   * @param {string} partnerId - Partner ID
   * @param {Object} locationData - Location data
   * @returns {Promise<Object>} Updated partner
   */
  async updateLocation(partnerId, locationData) {
    try {
      // Validate location data
      this.validateLocationData(locationData);

      // Update partner location
      const partner = await this.partnerModel.updateLocation(partnerId, locationData);

      // Create tracking record if partner is on active assignment
      const activeAssignments = await this.assignmentModel.getActiveAssignments(partnerId);
      if (activeAssignments.length > 0) {
        const latestAssignment = activeAssignments[0]; // Get most recent
        
        await this.trackingModel.create({
          assignment_id: latestAssignment.assignment_id,
          partner_id: partnerId,
          order_id: latestAssignment.order_id,
          latitude: locationData.latitude,
          longitude: locationData.longitude,
          accuracy: locationData.accuracy,
          speed: locationData.speed,
          heading: locationData.heading,
          device_type: locationData.device_type || 'mobile',
          device_id: locationData.device_id,
          battery_level: locationData.battery_level,
          is_charging: locationData.is_charging,
          network_type: locationData.network_type,
          signal_strength: locationData.signal_strength,
          event_type: 'location_update',
          tracking_metadata: {
            source: 'partner_update'
          }
        });
      }

      logger.debug('Partner location updated', {
        partner_id: partnerId,
        latitude: locationData.latitude,
        longitude: locationData.longitude
      });

      return {
        success: true,
        message: 'Location updated successfully',
        data: partner
      };
    } catch (error) {
      logger.error('Location update failed:', error);
      throw error;
    }
  }

  /**
   * Get available partners for order assignment
   * @param {Object} orderData - Order data
   * @returns {Promise<Array>} Available partners
   */
  async getAvailablePartners(orderData) {
    try {
      const {
        restaurant_latitude,
        restaurant_longitude,
        delivery_latitude,
        delivery_longitude,
        vehicle_type,
        max_delivery_radius_km
      } = orderData;

      // Calculate pickup location (restaurant)
      const pickupLat = restaurant_latitude;
      const pickupLng = restaurant_longitude;

      // Calculate search radius based on delivery distance
      const searchRadius = Math.min(
        max_delivery_radius_km || 20,
        Math.max(15, this.calculateDistance(pickupLat, pickupLng, delivery_latitude, delivery_longitude) + 10)
      );

      const filters = {
        latitude: pickupLat,
        longitude: pickupLng,
        radius_km: searchRadius,
        vehicle_type,
        max_concurrent_orders: 3,
        min_rating: 3.0
      };

      const availablePartners = await this.partnerModel.getAvailablePartners(filters);

      // Filter partners based on current workload
      const filteredPartners = await Promise.all(
        availablePartners.map(async (partner) => {
          const activeAssignments = await this.assignmentModel.getActiveAssignments(partner.partner_id);
          
          // Check if partner can take more orders
          if (activeAssignments.length >= partner.max_concurrent_orders) {
            return null;
          }

          // Calculate distance to pickup
          const distanceToPickup = this.calculateDistance(
            pickupLat, pickupLng,
            partner.current_latitude || partner.home_latitude,
            partner.current_longitude || partner.home_longitude
          );

          // Check if partner is within their max delivery radius
          if (distanceToPickup > partner.max_delivery_radius_km) {
            return null;
          }

          return {
            ...partner,
            distance_to_pickup: distanceToPickup,
            current_assignments: activeAssignments.length,
            estimated_pickup_time: this.calculateEstimatedPickupTime(distanceToPickup)
          };
        })
      );

      // Filter out null values and sort by distance and rating
      const validPartners = filteredPartners
        .filter(partner => partner !== null)
        .sort((a, b) => {
          // Sort by distance first, then by rating
          if (a.distance_to_pickup !== b.distance_to_pickup) {
            return a.distance_to_pickup - b.distance_to_pickup;
          }
          return b.rating - a.rating;
        });

      logger.info('Available partners retrieved', {
        order_id: orderData.order_id,
        total_found: validPartners.length,
        search_radius: searchRadius
      });

      return {
        success: true,
        message: 'Available partners retrieved successfully',
        data: validPartners
      };
    } catch (error) {
      logger.error('Failed to get available partners:', error);
      throw error;
    }
  }

  /**
   * Get partner details
   * @param {string} partnerId - Partner ID
   * @returns {Promise<Object>} Partner details
   */
  async getPartnerDetails(partnerId) {
    try {
      const partner = await this.partnerModel.findById(partnerId);
      if (!partner) {
        throw new Error('Partner not found');
      }

      // Get active assignments
      const activeAssignments = await this.assignmentModel.getActiveAssignments(partnerId);

      // Get recent performance
      const recentStats = await this.getPartnerRecentStats(partnerId);

      return {
        success: true,
        message: 'Partner details retrieved successfully',
        data: {
          ...partner,
          active_assignments: activeAssignments.length,
          recent_performance: recentStats
        }
      };
    } catch (error) {
      logger.error('Failed to get partner details:', error);
      throw error;
    }
  }

  /**
   * Get partner earnings
   * @param {string} partnerId - Partner ID
   * @param {Object} filters - Filters
   * @returns {Promise<Object>} Earnings data
   */
  async getPartnerEarnings(partnerId, filters = {}) {
    try {
      const { date_from, date_to, period_type = 'daily' } = filters;

      const partner = await this.partnerModel.findById(partnerId);
      if (!partner) {
        throw new Error('Partner not found');
      }

      // Get assignment statistics for earnings
      const assignmentStats = await this.assignmentModel.getStatistics({
        partner_id: partnerId,
        date_from,
        date_to
      });

      // Calculate earnings breakdown
      const earnings = {
        total_earnings: parseFloat(assignmentStats.total_earnings) || 0,
        total_fees: parseFloat(assignmentStats.total_fees) || 0,
        total_tips: parseFloat(assignmentStats.total_tips) || 0,
        average_earnings_per_delivery: parseFloat(assignmentStats.average_earnings) || 0,
        total_deliveries: parseInt(assignmentStats.delivered_assignments) || 0,
        current_balance: parseFloat(partner.current_balance) || 0,
        total_earned_to_date: parseFloat(partner.total_earnings) || 0
      };

      logger.info('Partner earnings retrieved', {
        partner_id: partnerId,
        total_earnings: earnings.total_earnings,
        total_deliveries: earnings.total_deliveries
      });

      return {
        success: true,
        message: 'Partner earnings retrieved successfully',
        data: earnings
      };
    } catch (error) {
      logger.error('Failed to get partner earnings:', error);
      throw error;
    }
  }

  /**
   * Get partner performance metrics
   * @param {string} partnerId - Partner ID
   * @param {Object} filters - Filters
   * @returns {Promise<Object>} Performance data
   */
  async getPartnerPerformance(partnerId, filters = {}) {
    try {
      const { date_from, date_to } = filters;

      const partner = await this.partnerModel.findById(partnerId);
      if (!partner) {
        throw new Error('Partner not found');
      }

      // Get assignment statistics
      const assignmentStats = await this.assignmentModel.getStatistics({
        partner_id: partnerId,
        date_from,
        date_to
      });

      // Get tracking statistics
      const trackingStats = await this.trackingModel.getStatistics({
        partner_id: partnerId,
        date_from,
        date_to
      });

      const performance = {
        rating: parseFloat(partner.rating) || 0,
        total_deliveries: parseInt(partner.total_deliveries) || 0,
        total_reviews: parseInt(partner.total_reviews) || 0,
        average_delivery_time: parseFloat(partner.average_delivery_time) || 0,
        on_time_delivery_rate: parseFloat(partner.on_time_delivery_rate) || 0,
        completion_rate: parseFloat(partner.completion_rate) || 0,
        recent_deliveries: parseInt(assignmentStats.delivered_assignments) || 0,
        recent_failed: parseInt(assignmentStats.failed_assignments) || 0,
        recent_cancelled: parseInt(assignmentStats.cancelled_assignments) || 0,
        recent_success_rate: assignmentStats.success_rate || 0,
        average_speed: parseFloat(trackingStats.average_speed) || 0,
        location_accuracy: parseFloat(trackingStats.average_accuracy) || 0,
        total_earnings: parseFloat(partner.total_earnings) || 0,
        earnings_per_delivery: assignmentStats.average_earnings || 0
      };

      logger.info('Partner performance retrieved', {
        partner_id: partnerId,
        rating: performance.rating,
        total_deliveries: performance.total_deliveries
      });

      return {
        success: true,
        message: 'Partner performance retrieved successfully',
        data: performance
      };
    } catch (error) {
      logger.error('Failed to get partner performance:', error);
      throw error;
    }
  }

  /**
   * Update partner rating
   * @param {string} partnerId - Partner ID
   * @param {number} rating - New rating
   * @returns {Promise<Object>} Updated partner
   */
  async updatePartnerRating(partnerId, rating) {
    try {
      // Validate rating
      if (rating < 1 || rating > 5) {
        throw new Error('Rating must be between 1 and 5');
      }

      const partner = await this.partnerModel.updateRating(partnerId, rating);

      logger.info('Partner rating updated', {
        partner_id: partnerId,
        new_rating: rating,
        new_average: partner.rating
      });

      return {
        success: true,
        message: 'Partner rating updated successfully',
        data: partner
      };
    } catch (error) {
      logger.error('Failed to update partner rating:', error);
      throw error;
    }
  }

  /**
   * Get partner statistics
   * @param {Object} filters - Filters
   * @returns {Promise<Object>} Statistics
   */
  async getPartnerStatistics(filters = {}) {
    try {
      const stats = await this.partnerModel.getStatistics(filters);

      return {
        success: true,
        message: 'Partner statistics retrieved successfully',
        data: stats
      };
    } catch (error) {
      logger.error('Failed to get partner statistics:', error);
      throw error;
    }
  }

  /**
   * Search partners
   * @param {Object} filters - Search filters
   * @returns {Promise<Object>} Search results
   */
  async searchPartners(filters = {}) {
    try {
      const results = await this.partnerModel.search(filters);

      return {
        success: true,
        message: 'Partners search completed',
        data: results
      };
    } catch (error) {
      logger.error('Failed to search partners:', error);
      throw error;
    }
  }

  /**
   * Generate JWT token for partner
   * @param {Object} partner - Partner data
   * @returns {string} JWT token
   */
  generateToken(partner) {
    const payload = {
      partner_id: partner.partner_id,
      email: partner.email,
      role: 'delivery_partner'
    };

    return jwt.sign(payload, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRE || '24h'
    });
  }

  /**
   * Validate partner registration data
   * @param {Object} data - Registration data
   * @throws {Error} Validation errors
   */
  validatePartnerRegistrationData(data) {
    const requiredFields = [
      'first_name', 'last_name', 'email', 'phone', 
      'password', 'vehicle_type', 'driver_license_number'
    ];

    for (const field of requiredFields) {
      if (!data[field]) {
        throw new Error(`${field} is required`);
      }
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(data.email)) {
      throw new Error('Invalid email format');
    }

    // Validate phone format
    const phoneRegex = /^[\d\s\-\+\(\)]+$/;
    if (!phoneRegex.test(data.phone)) {
      throw new Error('Invalid phone format');
    }

    // Validate vehicle type
    const validVehicleTypes = ['bicycle', 'motorcycle', 'car', 'scooter', 'van', 'truck'];
    if (!validVehicleTypes.includes(data.vehicle_type)) {
      throw new Error('Invalid vehicle type');
    }

    // Validate password strength
    if (data.password.length < 8) {
      throw new Error('Password must be at least 8 characters long');
    }
  }

  /**
   * Validate profile update data
   * @param {Object} data - Update data
   * @throws {Error} Validation errors
   */
  validateProfileUpdateData(data) {
    // Validate email if provided
    if (data.email) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(data.email)) {
        throw new Error('Invalid email format');
      }
    }

    // Validate phone if provided
    if (data.phone) {
      const phoneRegex = /^[\d\s\-\+\(\)]+$/;
      if (!phoneRegex.test(data.phone)) {
        throw new Error('Invalid phone format');
      }
    }

    // Validate vehicle type if provided
    if (data.vehicle_type) {
      const validVehicleTypes = ['bicycle', 'motorcycle', 'car', 'scooter', 'van', 'truck'];
      if (!validVehicleTypes.includes(data.vehicle_type)) {
        throw new Error('Invalid vehicle type');
      }
    }
  }

  /**
   * Validate location data
   * @param {Object} data - Location data
   * @throws {Error} Validation errors
   */
  validateLocationData(data) {
    if (!data.latitude || !data.longitude) {
      throw new Error('Latitude and longitude are required');
    }

    if (data.latitude < -90 || data.latitude > 90) {
      throw new Error('Latitude must be between -90 and 90');
    }

    if (data.longitude < -180 || data.longitude > 180) {
      throw new Error('Longitude must be between -180 and 180');
    }

    if (data.accuracy && (data.accuracy < 0 || data.accuracy > 1000)) {
      throw new Error('Accuracy must be between 0 and 1000 meters');
    }

    if (data.speed && (data.speed < 0 || data.speed > 500)) {
      throw new Error('Speed must be between 0 and 500 km/h');
    }

    if (data.heading && (data.heading < 0 || data.heading > 360)) {
      throw new Error('Heading must be between 0 and 360 degrees');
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
   * Calculate estimated pickup time
   * @param {number} distance - Distance in kilometers
   * @returns {number} Estimated time in minutes
   */
  calculateEstimatedPickupTime(distance) {
    // Average speed in city: 25 km/h
    const averageSpeed = 25;
    const timeHours = distance / averageSpeed;
    return Math.ceil(timeHours * 60); // Convert to minutes and round up
  }

  /**
   * Get partner recent statistics
   * @param {string} partnerId - Partner ID
   * @returns {Promise<Object>} Recent stats
   */
  async getPartnerRecentStats(partnerId) {
    try {
      const lastWeek = new Date();
      lastWeek.setDate(lastWeek.getDate() - 7);

      const assignmentStats = await this.assignmentModel.getStatistics({
        partner_id: partnerId,
        date_from: lastWeek.toISOString()
      });

      return {
        recent_deliveries: parseInt(assignmentStats.delivered_assignments) || 0,
        recent_failed: parseInt(assignmentStats.failed_assignments) || 0,
        recent_cancelled: parseInt(assignmentStats.cancelled_assignments) || 0,
        recent_success_rate: assignmentStats.success_rate || 0,
        recent_earnings: parseFloat(assignmentStats.total_earnings) || 0
      };
    } catch (error) {
      logger.error('Error getting recent stats:', error);
      return {
        recent_deliveries: 0,
        recent_failed: 0,
        recent_cancelled: 0,
        recent_success_rate: 0,
        recent_earnings: 0
      };
    }
  }
}

module.exports = DeliveryPartnerService;
