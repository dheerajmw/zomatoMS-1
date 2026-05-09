const { getDB } = require('../database/connection');
const logger = require('../utils/logger');
const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcryptjs');

class DeliveryPartner {
  constructor() {
    this.db = getDB();
  }

  /**
   * Create a new delivery partner
   * @param {Object} partnerData - Partner data
   * @returns {Promise<Object>} Created partner
   */
  async create(partnerData) {
    try {
      // Hash password
      const saltRounds = 12;
      const passwordHash = await bcrypt.hash(partnerData.password, saltRounds);

      const newPartner = {
        partner_id: uuidv4(),
        first_name: partnerData.first_name,
        last_name: partnerData.last_name,
        email: partnerData.email,
        phone: partnerData.phone,
        password_hash: passwordHash,
        vehicle_type: partnerData.vehicle_type,
        vehicle_make: partnerData.vehicle_make,
        vehicle_model: partnerData.vehicle_model,
        vehicle_color: partnerData.vehicle_color,
        license_plate: partnerData.license_plate,
        driver_license_number: partnerData.driver_license_number,
        driver_license_expiry: partnerData.driver_license_expiry,
        address_line_1: partnerData.address_line_1,
        address_line_2: partnerData.address_line_2,
        city: partnerData.city,
        state: partnerData.state,
        postal_code: partnerData.postal_code,
        country: partnerData.country || 'USA',
        home_latitude: partnerData.home_latitude,
        home_longitude: partnerData.home_longitude,
        working_hours: partnerData.working_hours || {},
        preferred_areas: partnerData.preferred_areas || [],
        max_delivery_radius_km: partnerData.max_delivery_radius_km || 15,
        max_concurrent_orders: partnerData.max_concurrent_orders || 3,
        accepts_cash_orders: partnerData.accepts_cash_orders !== false,
        accepts_card_orders: partnerData.accepts_card_orders !== false,
        emergency_contact_name: partnerData.emergency_contact_name,
        emergency_contact_phone: partnerData.emergency_contact_phone,
        emergency_contact_relationship: partnerData.emergency_contact_relationship,
        partner_metadata: partnerData.partner_metadata || {}
      };

      const [partner] = await this.db('delivery_partners').insert(newPartner).returning('*');
      
      // Remove password hash from response
      delete partner.password_hash;
      
      logger.info('Delivery partner created successfully', {
        partner_id: partner.partner_id,
        email: partner.email,
        phone: partner.phone,
        vehicle_type: partner.vehicle_type
      });

      return partner;
    } catch (error) {
      logger.error('Error creating delivery partner:', error);
      throw error;
    }
  }

  /**
   * Find partner by ID
   * @param {string} partnerId - Partner ID
   * @returns {Promise<Object|null>} Partner data or null
   */
  async findById(partnerId) {
    try {
      const partner = await this.db('delivery_partners')
        .where({ partner_id: partnerId })
        .first();

      if (partner) {
        delete partner.password_hash;
      }

      return partner || null;
    } catch (error) {
      logger.error('Error finding partner by ID:', error);
      throw error;
    }
  }

  /**
   * Find partner by email
   * @param {string} email - Email address
   * @returns {Promise<Object|null>} Partner data or null
   */
  async findByEmail(email) {
    try {
      const partner = await this.db('delivery_partners')
        .where({ email })
        .first();

      if (partner) {
        delete partner.password_hash;
      }

      return partner || null;
    } catch (error) {
      logger.error('Error finding partner by email:', error);
      throw error;
    }
  }

  /**
   * Find partner by phone
   * @param {string} phone - Phone number
   * @returns {Promise<Object|null>} Partner data or null
   */
  async findByPhone(phone) {
    try {
      const partner = await this.db('delivery_partners')
        .where({ phone })
        .first();

      if (partner) {
        delete partner.password_hash;
      }

      return partner || null;
    } catch (error) {
      logger.error('Error finding partner by phone:', error);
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
      // Remove sensitive fields that shouldn't be updated directly
      const { password_hash, partner_id, created_at, ...allowedUpdates } = updateData;

      const [partner] = await this.db('delivery_partners')
        .where({ partner_id: partnerId })
        .update({
          ...allowedUpdates,
          updated_at: new Date()
        })
        .returning('*');

      if (!partner) {
        throw new Error('Partner not found');
      }

      // Remove password hash from response
      delete partner.password_hash;

      logger.info('Partner profile updated', {
        partner_id: partnerId
      });

      return partner;
    } catch (error) {
      logger.error('Error updating partner profile:', error);
      throw error;
    }
  }

  /**
   * Update partner password
   * @param {string} partnerId - Partner ID
   * @param {string} newPassword - New password
   * @returns {Promise<Object>} Updated partner
   */
  async updatePassword(partnerId, newPassword) {
    try {
      const saltRounds = 12;
      const passwordHash = await bcrypt.hash(newPassword, saltRounds);

      const [partner] = await this.db('delivery_partners')
        .where({ partner_id: partnerId })
        .update({
          password_hash: passwordHash,
          updated_at: new Date()
        })
        .returning('*');

      if (!partner) {
        throw new Error('Partner not found');
      }

      // Remove password hash from response
      delete partner.password_hash;

      logger.info('Partner password updated', {
        partner_id: partnerId
      });

      return partner;
    } catch (error) {
      logger.error('Error updating partner password:', error);
      throw error;
    }
  }

  /**
   * Verify partner credentials
   * @param {string} email - Email address
   * @param {string} password - Password
   * @returns {Promise<Object|null>} Partner data or null
   */
  async verifyCredentials(email, password) {
    try {
      const partner = await this.db('delivery_partners')
        .where({ email })
        .first();

      if (!partner) {
        return null;
      }

      const isValidPassword = await bcrypt.compare(password, partner.password_hash);
      
      if (!isValidPassword) {
        return null;
      }

      // Remove password hash from response
      delete partner.password_hash;

      return partner;
    } catch (error) {
      logger.error('Error verifying partner credentials:', error);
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
  async updateAvailabilityStatus(partnerId, status, locationData = {}) {
    try {
      const updateData = {
        availability_status: status,
        updated_at: new Date()
      };

      // Update timestamps based on status
      const now = new Date();
      if (status === 'online') {
        updateData.last_online_at = now;
        updateData.last_activity_at = now;
      } else if (status === 'offline') {
        updateData.last_offline_at = now;
      }

      // Update location if provided
      if (locationData.latitude && locationData.longitude) {
        updateData.current_latitude = locationData.latitude;
        updateData.current_longitude = locationData.longitude;
        updateData.location_updated_at = now;
      }

      // Update device info if provided
      if (locationData.device_token) {
        updateData.device_token = locationData.device_token;
      }

      if (locationData.battery_level !== undefined) {
        updateData.battery_level = locationData.battery_level;
      }

      if (locationData.is_charging !== undefined) {
        updateData.is_charging = locationData.is_charging;
      }

      const [partner] = await this.db('delivery_partners')
        .where({ partner_id: partnerId })
        .update(updateData)
        .returning('*');

      if (!partner) {
        throw new Error('Partner not found');
      }

      // Remove password hash from response
      delete partner.password_hash;

      logger.info('Partner availability status updated', {
        partner_id: partnerId,
        new_status: status
      });

      return partner;
    } catch (error) {
      logger.error('Error updating partner availability status:', error);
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
      const updateData = {
        current_latitude: locationData.latitude,
        current_longitude: locationData.longitude,
        location_updated_at: new Date(),
        updated_at: new Date()
      };

      // Update additional location data
      if (locationData.battery_level !== undefined) {
        updateData.battery_level = locationData.battery_level;
      }

      if (locationData.is_charging !== undefined) {
        updateData.is_charging = locationData.is_charging;
      }

      if (locationData.device_token) {
        updateData.device_token = locationData.device_token;
      }

      const [partner] = await this.db('delivery_partners')
        .where({ partner_id: partnerId })
        .update(updateData)
        .returning('*');

      if (!partner) {
        throw new Error('Partner not found');
      }

      // Remove password hash from response
      delete partner.password_hash;

      return partner;
    } catch (error) {
      logger.error('Error updating partner location:', error);
      throw error;
    }
  }

  /**
   * Get available partners for assignment
   * @param {Object} filters - Filters
   * @returns {Promise<Array>} Available partners
   */
  async getAvailablePartners(filters = {}) {
    try {
      const {
        vehicle_type,
        max_delivery_radius_km,
        latitude,
        longitude,
        radius_km = 20,
        limit = 50
      } = filters;

      let query = this.db('delivery_partners')
        .where({
          status: 'active',
          availability_status: 'online'
        });

      // Filter by vehicle type
      if (vehicle_type) {
        query = query.where('vehicle_type', vehicle_type);
      }

      // Filter by delivery radius
      if (max_delivery_radius_km) {
        query = query.where('max_delivery_radius_km', '>=', max_delivery_radius_km);
      }

      // Filter by location if provided
      if (latitude && longitude) {
        // This is a simplified distance calculation
        // In production, you'd use proper geospatial queries
        query = query.whereRaw(`
          (
            6371 * acos(
              cos(radians(?)) * 
              cos(radians(current_latitude)) * 
              cos(radians(current_longitude - ?)) + 
              sin(radians(?)) * 
              sin(radians(current_latitude))
            )
          ) <= ?
        `, [latitude, longitude, latitude, radius_km]);
      }

      const partners = await query
        .select('*')
        .orderBy('rating', 'desc')
        .orderBy('total_deliveries', 'desc')
        .limit(limit);

      // Remove password hashes
      return partners.map(partner => {
        delete partner.password_hash;
        return partner;
      });
    } catch (error) {
      logger.error('Error getting available partners:', error);
      throw error;
    }
  }

  /**
   * Get partners by status
   * @param {string} status - Status
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Partners
   */
  async getByStatus(status, options = {}) {
    try {
      const { limit = 20, page = 1, sortBy = 'created_at', sortOrder = 'desc' } = options;

      const validSortFields = ['created_at', 'updated_at', 'rating', 'total_deliveries', 'last_online_at'];
      const sortField = validSortFields.includes(sortBy) ? sortBy : 'created_at';
      const sortDirection = sortOrder === 'asc' ? 'asc' : 'desc';

      const partners = await this.db('delivery_partners')
        .where({ status })
        .select('*')
        .orderBy(sortField, sortDirection)
        .limit(limit)
        .offset((page - 1) * limit);

      // Remove password hashes
      return partners.map(partner => {
        delete partner.password_hash;
        return partner;
      });
    } catch (error) {
      logger.error('Error getting partners by status:', error);
      throw error;
    }
  }

  /**
   * Update partner rating
   * @param {string} partnerId - Partner ID
   * @param {number} newRating - New rating
   * @returns {Promise<Object>} Updated partner
   */
  async updateRating(partnerId, newRating) {
    try {
      // Get current rating data
      const partner = await this.db('delivery_partners')
        .where({ partner_id: partnerId })
        .first();

      if (!partner) {
        throw new Error('Partner not found');
      }

      // Calculate new average rating
      const totalReviews = partner.total_reviews + 1;
      const currentTotalRating = partner.rating * partner.total_reviews;
      const newAverageRating = (currentTotalRating + newRating) / totalReviews;

      const [updatedPartner] = await this.db('delivery_partners')
        .where({ partner_id: partnerId })
        .update({
          rating: newAverageRating,
          total_reviews: totalReviews,
          updated_at: new Date()
        })
        .returning('*');

      // Remove password hash from response
      delete updatedPartner.password_hash;

      logger.info('Partner rating updated', {
        partner_id: partnerId,
        new_rating: newRating,
        new_average: newAverageRating
      });

      return updatedPartner;
    } catch (error) {
      logger.error('Error updating partner rating:', error);
      throw error;
    }
  }

  /**
   * Update partner earnings
   * @param {string} partnerId - Partner ID
   * @param {number} amount - Earnings amount
   * @returns {Promise<Object>} Updated partner
   */
  async updateEarnings(partnerId, amount) {
    try {
      const [partner] = await this.db('delivery_partners')
        .where({ partner_id: partnerId })
        .update({
          total_earnings: this.db.raw('total_earnings + ?', [amount]),
          current_balance: this.db.raw('current_balance + ?', [amount]),
          updated_at: new Date()
        })
        .returning('*');

      if (!partner) {
        throw new Error('Partner not found');
      }

      // Remove password hash from response
      delete partner.password_hash;

      logger.info('Partner earnings updated', {
        partner_id: partnerId,
        amount,
        new_total: partner.total_earnings,
        new_balance: partner.current_balance
      });

      return partner;
    } catch (error) {
      logger.error('Error updating partner earnings:', error);
      throw error;
    }
  }

  /**
   * Increment delivery count
   * @param {string} partnerId - Partner ID
   * @returns {Promise<Object>} Updated partner
   */
  async incrementDeliveryCount(partnerId) {
    try {
      const [partner] = await this.db('delivery_partners')
        .where({ partner_id: partnerId })
        .update({
          total_deliveries: this.db.raw('total_deliveries + 1'),
          updated_at: new Date()
        })
        .returning('*');

      if (!partner) {
        throw new Error('Partner not found');
      }

      // Remove password hash from response
      delete partner.password_hash;

      logger.info('Partner delivery count incremented', {
        partner_id: partnerId,
        new_total: partner.total_deliveries
      });

      return partner;
    } catch (error) {
      logger.error('Error incrementing delivery count:', error);
      throw error;
    }
  }

  /**
   * Get partner statistics
   * @param {Object} filters - Filters
   * @returns {Promise<Object>} Statistics
   */
  async getStatistics(filters = {}) {
    try {
      const { status, vehicle_type, date_from, date_to } = filters;

      let query = this.db('delivery_partners');

      if (status) {
        query = query.where('status', status);
      }

      if (vehicle_type) {
        query = query.where('vehicle_type', vehicle_type);
      }

      if (date_from) {
        query = query.where('created_at', '>=', date_from);
      }

      if (date_to) {
        query = query.where('created_at', '<=', date_to);
      }

      const stats = await query
        .select(
          this.db.raw('COUNT(*) as total_partners'),
          this.db.raw('AVG(rating) as average_rating'),
          this.db.raw('SUM(total_deliveries) as total_deliveries'),
          this.db.raw('AVG(total_deliveries) as average_deliveries'),
          this.db.raw('SUM(total_earnings) as total_earnings'),
          this.db.raw('AVG(total_earnings) as average_earnings'),
          this.db.raw('SUM(CASE WHEN availability_status = \'online\' THEN 1 ELSE 0 END) as online_partners'),
          this.db.raw('SUM(CASE WHEN is_verified = true THEN 1 ELSE 0 END) as verified_partners')
        )
        .first();

      // Get status breakdown
      const statusBreakdown = await query.clone()
        .select('status', this.db.raw('COUNT(*) as count'))
        .groupBy('status')
        .orderBy('count', 'desc');

      // Get vehicle type breakdown
      const vehicleBreakdown = await query.clone()
        .select('vehicle_type', this.db.raw('COUNT(*) as count'))
        .groupBy('vehicle_type')
        .orderBy('count', 'desc');

      return {
        ...stats,
        total_partners: parseInt(stats.total_partners) || 0,
        average_rating: parseFloat(stats.average_rating) || 0,
        total_deliveries: parseInt(stats.total_deliveries) || 0,
        average_deliveries: parseFloat(stats.average_deliveries) || 0,
        total_earnings: parseFloat(stats.total_earnings) || 0,
        average_earnings: parseFloat(stats.average_earnings) || 0,
        online_partners: parseInt(stats.online_partners) || 0,
        verified_partners: parseInt(stats.verified_partners) || 0,
        status_breakdown: statusBreakdown,
        vehicle_breakdown: vehicleBreakdown
      };
    } catch (error) {
      logger.error('Error getting partner statistics:', error);
      throw error;
    }
  }

  /**
   * Search partners
   * @param {Object} filters - Search filters
   * @returns {Promise<Object>} Search results
   */
  async search(filters = {}) {
    try {
      const {
        query,
        status,
        vehicle_type,
        availability_status,
        min_rating,
        max_rating,
        min_deliveries,
        max_deliveries,
        city,
        state,
        page = 1,
        limit = 20,
        sort_by = 'created_at',
        sort_order = 'desc'
      } = filters;

      let queryBuilder = this.db('delivery_partners');

      // Apply filters
      if (query) {
        queryBuilder = queryBuilder.where(function() {
          this.where('first_name', 'ilike', `%${query}%`)
            .orWhere('last_name', 'ilike', `%${query}%`)
            .orWhere('email', 'ilike', `%${query}%`)
            .orWhere('phone', 'ilike', `%${query}%`);
        });
      }

      if (status) {
        queryBuilder = queryBuilder.where('status', status);
      }

      if (vehicle_type) {
        queryBuilder = queryBuilder.where('vehicle_type', vehicle_type);
      }

      if (availability_status) {
        queryBuilder = queryBuilder.where('availability_status', availability_status);
      }

      if (min_rating) {
        queryBuilder = queryBuilder.where('rating', '>=', min_rating);
      }

      if (max_rating) {
        queryBuilder = queryBuilder.where('rating', '<=', max_rating);
      }

      if (min_deliveries) {
        queryBuilder = queryBuilder.where('total_deliveries', '>=', min_deliveries);
      }

      if (max_deliveries) {
        queryBuilder = queryBuilder.where('total_deliveries', '<=', max_deliveries);
      }

      if (city) {
        queryBuilder = queryBuilder.where('city', 'ilike', `%${city}%`);
      }

      if (state) {
        queryBuilder = queryBuilder.where('state', 'ilike', `%${state}%`);
      }

      // Get total count
      const totalQuery = queryBuilder.clone().clearSelect().clearOrder().count('* as total');
      const [{ total }] = await totalQuery;

      // Apply sorting and pagination
      const validSortFields = ['created_at', 'updated_at', 'rating', 'total_deliveries', 'last_online_at'];
      const sortField = validSortFields.includes(sort_by) ? sortBy : 'created_at';
      const sortDirection = sort_order === 'asc' ? 'asc' : 'desc';

      const partners = await queryBuilder
        .select('*')
        .orderBy(sortField, sortDirection)
        .limit(limit)
        .offset((page - 1) * limit);

      // Remove password hashes
      const partnersWithoutPasswords = partners.map(partner => {
        delete partner.password_hash;
        return partner;
      });

      return {
        partners: partnersWithoutPasswords,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: parseInt(total),
          totalPages: Math.ceil(total / limit)
        }
      };
    } catch (error) {
      logger.error('Error searching partners:', error);
      throw error;
    }
  }
}

module.exports = DeliveryPartner;
