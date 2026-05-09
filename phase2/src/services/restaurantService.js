const Restaurant = require('../models/Restaurant');
const logger = require('../utils/logger');
const GroqService = require('./groqService');

class RestaurantService {
  constructor() {
    this.restaurantModel = new Restaurant();
    this.groqService = new GroqService();
  }

  /**
   * Register a new restaurant
   * @param {Object} restaurantData - Restaurant registration data
   * @returns {Promise<Object>} Registration result
   */
  async register(restaurantData) {
    try {
      // Validate required fields
      this.validateRegistrationData(restaurantData);

      // Check if owner already has a restaurant (optional business rule)
      const existingRestaurants = await this.restaurantModel.findByOwnerId(restaurantData.owner_id);
      if (existingRestaurants.length > 0) {
        throw new Error('Owner already has a registered restaurant');
      }

      // Create restaurant
      const restaurant = await this.restaurantModel.create(restaurantData);

      // Generate AI content if enabled
      if (process.env.ENABLE_CONTENT_GENERATION === 'true') {
        await this.generateAIContent(restaurant);
      }

      logger.info('Restaurant registered successfully', {
        restaurant_id: restaurant.restaurant_id,
        name: restaurant.name,
        owner_id: restaurant.owner_id
      });

      return {
        success: true,
        message: 'Restaurant registered successfully. Pending verification.',
        data: restaurant
      };
    } catch (error) {
      logger.error('Restaurant registration failed:', error);
      throw error;
    }
  }

  /**
   * Update restaurant profile
   * @param {string} restaurantId - Restaurant ID
   * @param {Object} updateData - Update data
   * @param {string} userId - User ID making the update
   * @returns {Promise<Object>} Update result
   */
  async updateProfile(restaurantId, updateData, userId) {
    try {
      // Get restaurant to verify ownership
      const restaurant = await this.restaurantModel.findById(restaurantId);
      if (!restaurant) {
        throw new Error('Restaurant not found');
      }

      // Verify ownership
      if (restaurant.owner_id !== userId) {
        throw new Error('Unauthorized: You can only update your own restaurant');
      }

      // Update restaurant
      const updatedRestaurant = await this.restaurantModel.update(restaurantId, updateData);

      logger.info('Restaurant profile updated', {
        restaurant_id: restaurantId,
        updated_by: userId
      });

      return {
        success: true,
        message: 'Restaurant profile updated successfully',
        data: updatedRestaurant
      };
    } catch (error) {
      logger.error('Restaurant profile update failed:', error);
      throw error;
    }
  }

  /**
   * Get restaurant details
   * @param {string} restaurantId - Restaurant ID
   * @returns {Promise<Object>} Restaurant details
   */
  async getRestaurantDetails(restaurantId) {
    try {
      const restaurant = await this.restaurantModel.findById(restaurantId);
      if (!restaurant) {
        throw new Error('Restaurant not found');
      }

      // Get additional statistics
      const statistics = await this.restaurantModel.getStatistics(restaurantId);

      return {
        success: true,
        message: 'Restaurant details retrieved successfully',
        data: {
          ...restaurant,
          statistics
        }
      };
    } catch (error) {
      logger.error('Failed to get restaurant details:', error);
      throw error;
    }
  }

  /**
   * Get restaurant by slug
   * @param {string} slug - Restaurant slug
   * @returns {Promise<Object>} Restaurant details
   */
  async getRestaurantBySlug(slug) {
    try {
      const restaurant = await this.restaurantModel.findBySlug(slug);
      if (!restaurant) {
        throw new Error('Restaurant not found');
      }

      // Get additional statistics
      const statistics = await this.restaurantModel.getStatistics(restaurant.restaurant_id);

      return {
        success: true,
        message: 'Restaurant details retrieved successfully',
        data: {
          ...restaurant,
          statistics
        }
      };
    } catch (error) {
      logger.error('Failed to get restaurant by slug:', error);
      throw error;
    }
  }

  /**
   * Get restaurants by owner
   * @param {string} ownerId - Owner user ID
   * @returns {Promise<Object>} Owner's restaurants
   */
  async getRestaurantsByOwner(ownerId) {
    try {
      const restaurants = await this.restaurantModel.findByOwnerId(ownerId);

      return {
        success: true,
        message: 'Restaurants retrieved successfully',
        data: restaurants
      };
    } catch (error) {
      logger.error('Failed to get restaurants by owner:', error);
      throw error;
    }
  }

  /**
   * Search restaurants
   * @param {Object} searchParams - Search parameters
   * @returns {Promise<Object>} Search results
   */
  async searchRestaurants(searchParams) {
    try {
      const results = await this.restaurantModel.search(searchParams);

      // Log search for analytics
      await this.logSearch(searchParams, results.restaurants.length);

      return {
        success: true,
        message: 'Restaurant search completed',
        data: results
      };
    } catch (error) {
      logger.error('Restaurant search failed:', error);
      throw error;
    }
  }

  /**
   * Get featured restaurants
   * @param {Object} options - Options
   * @returns {Promise<Object>} Featured restaurants
   */
  async getFeaturedRestaurants(options = {}) {
    try {
      const restaurants = await this.restaurantModel.getFeatured(options);

      return {
        success: true,
        message: 'Featured restaurants retrieved successfully',
        data: restaurants
      };
    } catch (error) {
      logger.error('Failed to get featured restaurants:', error);
      throw error;
    }
  }

  /**
   * Get restaurants by cuisine type
   * @param {string} cuisineType - Cuisine type
   * @param {Object} options - Options
   * @returns {Promise<Object>} Restaurants by cuisine
   */
  async getRestaurantsByCuisine(cuisineType, options = {}) {
    try {
      const restaurants = await this.restaurantModel.getByCuisineType(cuisineType, options);

      return {
        success: true,
        message: 'Restaurants by cuisine retrieved successfully',
        data: restaurants
      };
    } catch (error) {
      logger.error('Failed to get restaurants by cuisine:', error);
      throw error;
    }
  }

  /**
   * Verify restaurant (admin function)
   * @param {string} restaurantId - Restaurant ID
   * @param {string} status - Verification status
   * @returns {Promise<Object>} Verification result
   */
  async verifyRestaurant(restaurantId, status) {
    try {
      const restaurant = await this.restaurantModel.verify(restaurantId, status);

      logger.info('Restaurant verification processed', {
        restaurant_id: restaurantId,
        verification_status: status
      });

      return {
        success: true,
        message: `Restaurant ${status} successfully`,
        data: restaurant
      };
    } catch (error) {
      logger.error('Restaurant verification failed:', error);
      throw error;
    }
  }

  /**
   * Toggle restaurant active status (admin function)
   * @param {string} restaurantId - Restaurant ID
   * @param {boolean} isActive - Active status
   * @returns {Promise<Object>} Toggle result
   */
  async toggleRestaurantStatus(restaurantId, isActive) {
    try {
      const restaurant = await this.restaurantModel.toggleActive(restaurantId, isActive);

      logger.info('Restaurant status toggled', {
        restaurant_id: restaurantId,
        is_active: isActive
      });

      return {
        success: true,
        message: `Restaurant ${isActive ? 'activated' : 'deactivated'} successfully`,
        data: restaurant
      };
    } catch (error) {
      logger.error('Restaurant status toggle failed:', error);
      throw error;
    }
  }

  /**
   * Update restaurant rating
   * @param {string} restaurantId - Restaurant ID
   * @param {number} rating - New rating
   * @returns {Promise<Object>} Update result
   */
  async updateRestaurantRating(restaurantId, rating) {
    try {
      // Get current restaurant to calculate new average
      const restaurant = await this.restaurantModel.findById(restaurantId);
      if (!restaurant) {
        throw new Error('Restaurant not found');
      }

      // Calculate new rating (this is simplified - in reality you'd recalculate from all reviews)
      const newRating = ((restaurant.rating * restaurant.review_count) + rating) / (restaurant.review_count + 1);
      const newReviewCount = restaurant.review_count + 1;

      const updatedRestaurant = await this.restaurantModel.updateRating(restaurantId, newRating, newReviewCount);

      return {
        success: true,
        message: 'Restaurant rating updated successfully',
        data: updatedRestaurant
      };
    } catch (error) {
      logger.error('Restaurant rating update failed:', error);
      throw error;
    }
  }

  /**
   * Generate AI content for restaurant
   * @param {Object} restaurant - Restaurant data
   * @returns {Promise<void>}
   */
  async generateAIContent(restaurant) {
    if (!this.groqService.isAvailable()) {
      logger.warn('Groq service not available for AI content generation');
      return;
    }

    try {
      // Generate AI description
      const aiDescription = await this.groqService.generateRestaurantContent(
        {
          name: restaurant.name,
          cuisineType: restaurant.cuisine_type,
          location: `${restaurant.city}, ${restaurant.state}`,
          rating: restaurant.rating,
          specialties: restaurant.tags || []
        },
        'description'
      );

      // Generate AI tagline
      const aiTagline = await this.groqService.generateRestaurantContent(
        {
          name: restaurant.name,
          cuisineType: restaurant.cuisine_type
        },
        'tagline'
      );

      // Update restaurant with AI content
      await this.restaurantModel.update(restaurant.restaurant_id, {
        ai_description: aiDescription,
        ai_tagline: aiTagline,
        ai_content_generated: true
      });

      logger.info('AI content generated for restaurant', {
        restaurant_id: restaurant.restaurant_id
      });
    } catch (error) {
      logger.error('AI content generation failed:', error);
      // Don't throw error - AI content is optional
    }
  }

  /**
   * Validate restaurant registration data
   * @param {Object} data - Registration data
   * @throws {Error} Validation errors
   */
  validateRegistrationData(data) {
    const requiredFields = ['owner_id', 'name', 'cuisine_type'];
    
    for (const field of requiredFields) {
      if (!data[field]) {
        throw new Error(`${field} is required`);
      }
    }

    // Validate email format if provided
    if (data.email && !this.isValidEmail(data.email)) {
      throw new Error('Invalid email format');
    }

    // Validate phone format if provided
    if (data.phone && !this.isValidPhone(data.phone)) {
      throw new Error('Invalid phone format');
    }

    // Validate coordinates if provided
    if (data.latitude && data.longitude) {
      if (!this.isValidCoordinates(data.latitude, data.longitude)) {
        throw new Error('Invalid coordinates');
      }
    }
  }

  /**
   * Validate email format
   * @param {string} email - Email address
   * @returns {boolean} Valid email
   */
  isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  /**
   * Validate phone format
   * @param {string} phone - Phone number
   * @returns {boolean} Valid phone
   */
  isValidPhone(phone) {
    const phoneRegex = /^[\d\s\-\+\(\)]+$/;
    return phoneRegex.test(phone) && phone.length >= 10;
  }

  /**
   * Validate coordinates
   * @param {number} lat - Latitude
   * @param {number} lng - Longitude
   * @returns {boolean} Valid coordinates
   */
  isValidCoordinates(lat, lng) {
    return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
  }

  /**
   * Log search for analytics
   * @param {Object} searchParams - Search parameters
   * @param {number} resultCount - Number of results
   * @returns {Promise<void>}
   */
  async logSearch(searchParams, resultCount) {
    // This would log to search_logs table for analytics
    // Implementation would depend on the search_logs model
    logger.debug('Search logged', {
      query: searchParams.query,
      filters: Object.keys(searchParams).filter(key => key !== 'query' && key !== 'page' && key !== 'limit'),
      result_count: resultCount
    });
  }

  /**
   * Get restaurant dashboard data
   * @param {string} restaurantId - Restaurant ID
   * @param {string} userId - User ID (for authorization)
   * @returns {Promise<Object>} Dashboard data
   */
  async getDashboardData(restaurantId, userId) {
    try {
      const restaurant = await this.restaurantModel.findById(restaurantId);
      if (!restaurant) {
        throw new Error('Restaurant not found');
      }

      if (restaurant.owner_id !== userId) {
        throw new Error('Unauthorized: You can only access your own restaurant dashboard');
      }

      const statistics = await this.restaurantModel.getStatistics(restaurantId);

      return {
        success: true,
        message: 'Dashboard data retrieved successfully',
        data: {
          restaurant,
          statistics
        }
      };
    } catch (error) {
      logger.error('Failed to get dashboard data:', error);
      throw error;
    }
  }
}

module.exports = RestaurantService;
