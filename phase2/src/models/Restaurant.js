const { getDB } = require('../database/connection');
const logger = require('../utils/logger');
const { v4: uuidv4 } = require('uuid');
const slugify = require('slugify');

class Restaurant {
  constructor() {
    this.db = getDB();
  }

  /**
   * Create a new restaurant
   * @param {Object} restaurantData - Restaurant data
   * @returns {Promise<Object>} Created restaurant
   */
  async create(restaurantData) {
    try {
      // Generate slug from name
      const slug = this.generateSlug(restaurantData.name);
      
      // Prepare restaurant data
      const newRestaurant = {
        restaurant_id: uuidv4(),
        owner_id: restaurantData.owner_id,
        name: restaurantData.name,
        description: restaurantData.description || null,
        cuisine_type: restaurantData.cuisine_type,
        phone: restaurantData.phone || null,
        email: restaurantData.email || null,
        address_line_1: restaurantData.address_line_1 || null,
        address_line_2: restaurantData.address_line_2 || null,
        city: restaurantData.city || null,
        state: restaurantData.state || null,
        postal_code: restaurantData.postal_code || null,
        country: restaurantData.country || null,
        latitude: restaurantData.latitude || null,
        longitude: restaurantData.longitude || null,
        operating_hours: restaurantData.operating_hours || {},
        delivery_radius: restaurantData.delivery_radius || 10.00,
        min_order_amount: restaurantData.min_order_amount || 0.00,
        delivery_charge: restaurantData.delivery_charge || 0.00,
        is_delivery_available: restaurantData.is_delivery_available !== undefined ? restaurantData.is_delivery_available : true,
        license_number: restaurantData.license_number || null,
        tax_id: restaurantData.tax_id || null,
        website: restaurantData.website || null,
        social_media: restaurantData.social_media || null,
        logo_url: restaurantData.logo_url || null,
        banner_url: restaurantData.banner_url || null,
        gallery_images: restaurantData.gallery_images || [],
        slug,
        verification_status: 'pending',
        is_active: false, // Inactive until verified
        is_verified: false,
        is_featured: false,
        rating: 0.00,
        review_count: 0,
        tags: restaurantData.tags || [],
        ai_content_generated: false
      };

      const [restaurant] = await this.db('restaurants').insert(newRestaurant).returning('*');
      
      logger.info('Restaurant created successfully', {
        restaurant_id: restaurant.restaurant_id,
        name: restaurant.name,
        owner_id: restaurant.owner_id
      });

      return restaurant;
    } catch (error) {
      logger.error('Error creating restaurant:', error);
      throw error;
    }
  }

  /**
   * Find restaurant by ID
   * @param {string} restaurantId - Restaurant ID
   * @returns {Promise<Object|null>} Restaurant data or null
   */
  async findById(restaurantId) {
    try {
      const restaurant = await this.db('restaurants')
        .where({ restaurant_id: restaurantId })
        .first();

      return restaurant || null;
    } catch (error) {
      logger.error('Error finding restaurant by ID:', error);
      throw error;
    }
  }

  /**
   * Find restaurant by slug
   * @param {string} slug - Restaurant slug
   * @returns {Promise<Object|null>} Restaurant data or null
   */
  async findBySlug(slug) {
    try {
      const restaurant = await this.db('restaurants')
        .where({ slug })
        .first();

      return restaurant || null;
    } catch (error) {
      logger.error('Error finding restaurant by slug:', error);
      throw error;
    }
  }

  /**
   * Find restaurants by owner ID
   * @param {string} ownerId - Owner user ID
   * @returns {Promise<Array>} Array of restaurants
   */
  async findByOwnerId(ownerId) {
    try {
      const restaurants = await this.db('restaurants')
        .where({ owner_id: ownerId })
        .orderBy('created_at', 'desc');

      return restaurants;
    } catch (error) {
      logger.error('Error finding restaurants by owner ID:', error);
      throw error;
    }
  }

  /**
   * Update restaurant information
   * @param {string} restaurantId - Restaurant ID
   * @param {Object} updateData - Update data
   * @returns {Promise<Object>} Updated restaurant
   */
  async update(restaurantId, updateData) {
    try {
      // Remove fields that shouldn't be updated directly
      const { restaurant_id, owner_id, created_at, ...allowedUpdates } = updateData;
      
      // Update slug if name is being updated
      if (allowedUpdates.name) {
        allowedUpdates.slug = this.generateSlug(allowedUpdates.name);
      }

      const [restaurant] = await this.db('restaurants')
        .where({ restaurant_id })
        .update({
          ...allowedUpdates,
          updated_at: new Date()
        })
        .returning('*');

      if (!restaurant) {
        throw new Error('Restaurant not found');
      }

      logger.info('Restaurant updated successfully', {
        restaurant_id,
        updated_fields: Object.keys(allowedUpdates)
      });

      return restaurant;
    } catch (error) {
      logger.error('Error updating restaurant:', error);
      throw error;
    }
  }

  /**
   * Update restaurant rating
   * @param {string} restaurantId - Restaurant ID
   * @param {number} newRating - New rating
   * @param {number} reviewCount - Review count
   * @returns {Promise<Object>} Updated restaurant
   */
  async updateRating(restaurantId, newRating, reviewCount) {
    try {
      const [restaurant] = await this.db('restaurants')
        .where({ restaurant_id: restaurantId })
        .update({
          rating: newRating,
          review_count: reviewCount,
          updated_at: new Date()
        })
        .returning('*');

      logger.info('Restaurant rating updated', {
        restaurant_id: restaurantId,
        new_rating: newRating,
        review_count: reviewCount
      });

      return restaurant;
    } catch (error) {
      logger.error('Error updating restaurant rating:', error);
      throw error;
    }
  }

  /**
   * Verify restaurant
   * @param {string} restaurantId - Restaurant ID
   * @param {string} status - Verification status
   * @returns {Promise<Object>} Updated restaurant
   */
  async verify(restaurantId, status = 'approved') {
    try {
      const [restaurant] = await this.db('restaurants')
        .where({ restaurant_id: restaurantId })
        .update({
          verification_status: status,
          is_verified: status === 'approved',
          is_active: status === 'approved',
          updated_at: new Date()
        })
        .returning('*');

      if (!restaurant) {
        throw new Error('Restaurant not found');
      }

      logger.info('Restaurant verification updated', {
        restaurant_id: restaurantId,
        verification_status: status
      });

      return restaurant;
    } catch (error) {
      logger.error('Error verifying restaurant:', error);
      throw error;
    }
  }

  /**
   * Toggle restaurant active status
   * @param {string} restaurantId - Restaurant ID
   * @param {boolean} isActive - Active status
   * @returns {Promise<Object>} Updated restaurant
   */
  async toggleActive(restaurantId, isActive) {
    try {
      const [restaurant] = await this.db('restaurants')
        .where({ restaurant_id: restaurantId })
        .update({
          is_active: isActive,
          updated_at: new Date()
        })
        .returning('*');

      if (!restaurant) {
        throw new Error('Restaurant not found');
      }

      logger.info('Restaurant active status toggled', {
        restaurant_id: restaurantId,
        is_active: isActive
      });

      return restaurant;
    } catch (error) {
      logger.error('Error toggling restaurant active status:', error);
      throw error;
    }
  }

  /**
   * Search restaurants with filters
   * @param {Object} filters - Search filters
   * @returns {Promise<Object>} Search results with pagination
   */
  async search(filters = {}) {
    try {
      const {
        query,
        cuisine_type,
        city,
        state,
        is_active = true,
        is_verified = true,
        min_rating,
        max_rating,
        price_range,
        is_delivery_available,
        latitude,
        longitude,
        radius,
        page = 1,
        limit = 20,
        sort_by = 'rating',
        sort_order = 'desc'
      } = filters;

      let queryBuilder = this.db('restaurants');

      // Apply filters
      if (query) {
        queryBuilder = queryBuilder.where(function() {
          this.where('name', 'ilike', `%${query}%`)
            .orWhere('description', 'ilike', `%${query}%`)
            .orWhere('cuisine_type', 'ilike', `%${query}%`);
        });
      }

      if (cuisine_type) {
        queryBuilder = queryBuilder.where('cuisine_type', 'ilike', `%${cuisine_type}%`);
      }

      if (city) {
        queryBuilder = queryBuilder.where('city', 'ilike', `%${city}%`);
      }

      if (state) {
        queryBuilder = queryBuilder.where('state', 'ilike', `%${state}%`);
      }

      if (is_active !== undefined) {
        queryBuilder = queryBuilder.where('is_active', is_active);
      }

      if (is_verified !== undefined) {
        queryBuilder = queryBuilder.where('is_verified', is_verified);
      }

      if (min_rating) {
        queryBuilder = queryBuilder.where('rating', '>=', min_rating);
      }

      if (max_rating) {
        queryBuilder = queryBuilder.where('rating', '<=', max_rating);
      }

      if (is_delivery_available !== undefined) {
        queryBuilder = queryBuilder.where('is_delivery_available', is_delivery_available);
      }

      // Location-based search
      if (latitude && longitude && radius) {
        queryBuilder = queryBuilder.whereRaw(`
          ST_DWithin(
            ST_MakePoint(longitude, latitude)::geography,
            ST_MakePoint(?, ?)::geography,
            ?
          )
        `, [longitude, latitude, radius * 1000]); // Convert km to meters
      }

      // Get total count for pagination
      const totalQuery = queryBuilder.clone().clearSelect().clearOrder().count('* as total');
      const [{ total }] = await totalQuery;

      // Apply sorting and pagination
      const validSortFields = ['name', 'rating', 'review_count', 'created_at', 'updated_at'];
      const sortField = validSortFields.includes(sort_by) ? sort_by : 'rating';
      const sortDirection = sort_order === 'asc' ? 'asc' : 'desc';

      const restaurants = await queryBuilder
        .select('*')
        .orderBy(sortField, sortDirection)
        .limit(limit)
        .offset((page - 1) * limit);

      return {
        restaurants,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: parseInt(total),
          totalPages: Math.ceil(total / limit)
        }
      };
    } catch (error) {
      logger.error('Error searching restaurants:', error);
      throw error;
    }
  }

  /**
   * Get featured restaurants
   * @param {Object} options - Options
   * @returns {Promise<Array>} Featured restaurants
   */
  async getFeatured(options = {}) {
    const { limit = 10, city, cuisine_type } = options;

    try {
      let queryBuilder = this.db('restaurants')
        .where({ is_featured: true, is_active: true, is_verified: true });

      if (city) {
        queryBuilder = queryBuilder.where('city', 'ilike', `%${city}%`);
      }

      if (cuisine_type) {
        queryBuilder = queryBuilder.where('cuisine_type', 'ilike', `%${cuisine_type}%`);
      }

      const restaurants = await queryBuilder
        .orderBy('rating', 'desc')
        .limit(limit);

      return restaurants;
    } catch (error) {
      logger.error('Error getting featured restaurants:', error);
      throw error;
    }
  }

  /**
   * Get restaurants by cuisine type
   * @param {string} cuisineType - Cuisine type
   * @param {Object} options - Options
   * @returns {Promise<Array>} Restaurants
   */
  async getByCuisineType(cuisineType, options = {}) {
    const { limit = 20, page = 1 } = options;

    try {
      const restaurants = await this.db('restaurants')
        .where({
          cuisine_type: cuisineType,
          is_active: true,
          is_verified: true
        })
        .orderBy('rating', 'desc')
        .limit(limit)
        .offset((page - 1) * limit);

      return restaurants;
    } catch (error) {
      logger.error('Error getting restaurants by cuisine type:', error);
      throw error;
    }
  }

  /**
   * Soft delete restaurant
   * @param {string} restaurantId - Restaurant ID
   * @returns {Promise<boolean>} Success status
   */
  async softDelete(restaurantId) {
    try {
      const result = await this.db('restaurants')
        .where({ restaurant_id: restaurantId })
        .update({
          is_active: false,
          updated_at: new Date()
        });

      const success = result > 0;

      if (success) {
        logger.info('Restaurant soft deleted', { restaurant_id: restaurantId });
      }

      return success;
    } catch (error) {
      logger.error('Error soft deleting restaurant:', error);
      throw error;
    }
  }

  /**
   * Generate unique slug from restaurant name
   * @param {string} name - Restaurant name
   * @returns {string} Unique slug
   */
  generateSlug(name) {
    const baseSlug = slugify(name, {
      lower: true,
      strict: true,
      remove: /[*+~.()'"!:@]/g
    });

    // In a real implementation, you'd check for uniqueness
    // For now, just return the base slug
    return baseSlug;
  }

  /**
   * Get restaurant statistics
   * @param {string} restaurantId - Restaurant ID
   * @returns {Promise<Object>} Restaurant statistics
   */
  async getStatistics(restaurantId) {
    try {
      const [restaurant] = await this.db('restaurants')
        .where({ restaurant_id: restaurantId })
        .select('rating', 'review_count', 'is_active', 'is_verified');

      if (!restaurant) {
        throw new Error('Restaurant not found');
      }

      // Get menu items count
      const [{ menu_items_count }] = await this.db('menu_items')
        .where({ restaurant_id: restaurantId, is_available: true })
        .count('* as menu_items_count');

      // Get reviews from last 30 days
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const [{ recent_reviews_count }] = await this.db('restaurant_reviews')
        .where({ restaurant_id: restaurantId })
        .where('created_at', '>=', thirtyDaysAgo)
        .count('* as recent_reviews_count');

      return {
        ...restaurant,
        menu_items_count: parseInt(menu_items_count),
        recent_reviews_count: parseInt(recent_reviews_count)
      };
    } catch (error) {
      logger.error('Error getting restaurant statistics:', error);
      throw error;
    }
  }
}

module.exports = Restaurant;
