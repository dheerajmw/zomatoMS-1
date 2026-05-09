const fs = require('fs');
const path = require('path');
const logger = require('../utils/logger');

class RestaurantRecommendationService {
  constructor() {
    this.restaurants = [];
    this.loadRestaurants();
  }

  /**
   * Load restaurants from imported data
   */
  async loadRestaurants() {
    try {
      const dataPath = path.join(__dirname, '../../../data/zomato_sample.json');
      
      if (fs.existsSync(dataPath)) {
        const rawData = fs.readFileSync(dataPath, 'utf8');
        this.restaurants = JSON.parse(rawData);
        logger.info(`Loaded ${this.restaurants.length} restaurants for recommendations`);
      } else {
        // Fallback to CSV if JSON not available
        const csvPath = path.join(__dirname, '../../../data/zomato_restaurants.csv');
        if (fs.existsSync(csvPath)) {
          this.restaurants = await this.parseCSV(csvPath);
          logger.info(`Loaded ${this.restaurants.length} restaurants from CSV for recommendations`);
        }
      }
    } catch (error) {
      logger.error('Error loading restaurants:', error);
      this.restaurants = [];
    }
  }

  /**
   * Parse CSV file (fallback method)
   * @param {string} filePath - Path to CSV file
   * @returns {Promise<Array>} Array of restaurants
   */
  async parseCSV(filePath) {
    const csv = require('csv-parser');
    return new Promise((resolve, reject) => {
      const results = [];
      fs.createReadStream(filePath)
        .pipe(csv())
        .on('data', (row) => results.push(row))
        .on('end', () => resolve(results))
        .on('error', reject);
    });
  }

  /**
   * Generate restaurant recommendations based on user preferences
   * @param {Object} userPreferences - User preferences
   * @returns {Promise<Object>} Recommendations
   */
  async generateRecommendations(userPreferences) {
    try {
      const { location, budget, rating, cuisine, additionalPreferences = {} } = userPreferences;
      
      logger.info('Generating recommendations', userPreferences);
      
      // Filter restaurants based on criteria
      let filteredRestaurants = this.restaurants.filter(restaurant => {
        // Location filter
        if (location && !this.matchesLocation(restaurant, location)) {
          return false;
        }
        
        // Budget filter
        if (budget && !this.matchesBudget(restaurant, budget)) {
          return false;
        }
        
        // Rating filter
        if (rating && !this.matchesRating(restaurant, rating)) {
          return false;
        }
        
        // Cuisine filter
        if (cuisine && !this.matchesCuisine(restaurant, cuisine)) {
          return false;
        }
        
        return true;
      });
      
      logger.info(`Filtered to ${filteredRestaurants.length} restaurants`);
      
      // Score and rank restaurants
      const scoredRestaurants = filteredRestaurants.map(restaurant => ({
        ...restaurant,
        score: this.calculateScore(restaurant, userPreferences),
        matchReasons: this.getMatchReasons(restaurant, userPreferences)
      }));
      
      // Sort by score (descending)
      scoredRestaurants.sort((a, b) => b.score - a.score);
      
      // Get top recommendations
      const topRecommendations = scoredRestaurants.slice(0, 10);
      
      // Generate LLM-enhanced recommendations
      const enhancedRecommendations = await this.enhanceWithLLM(topRecommendations, userPreferences);
      
      return {
        success: true,
        message: `Found ${filteredRestaurants.length} matching restaurants`,
        data: {
          user_preferences: userPreferences,
          total_matches: filteredRestaurants.length,
          recommendations: enhancedRecommendations,
          search_summary: this.generateSearchSummary(userPreferences, filteredRestaurants.length)
        }
      };
    } catch (error) {
      logger.error('Error generating recommendations:', error);
      throw error;
    }
  }

  /**
   * Check if restaurant matches location
   * @param {Object} restaurant - Restaurant data
   * @param {string} location - User's location preference
   * @returns {boolean} Location match
   */
  matchesLocation(restaurant, location) {
    const restaurantLocation = (restaurant.location || restaurant['listed_in(city)'] || '').toLowerCase();
    const userLocation = location.toLowerCase();
    
    // Exact match
    if (restaurantLocation === userLocation) {
      return true;
    }
    
    // Partial match
    if (restaurantLocation.includes(userLocation) || userLocation.includes(restaurantLocation)) {
      return true;
    }
    
    // Common location variations
    const locationVariations = {
      'delhi': ['new delhi', 'delhi ncr', 'ncr', 'gurgaon', 'noida', 'faridabad', 'ghaziabad'],
      'bangalore': ['bengaluru', 'bangalore urban', 'bengaluru urban'],
      'mumbai': ['bombay', 'mumbai city'],
      'pune': ['pune city'],
      'hyderabad': ['hyd'],
      'chennai': ['madras']
    };
    
    const variations = locationVariations[userLocation.toLowerCase()] || [];
    return variations.some(variation => 
      restaurantLocation.includes(variation) || variation.includes(restaurantLocation)
    );
  }

  /**
   * Check if restaurant matches budget
   * @param {Object} restaurant - Restaurant data
   * @param {number} budget - User's budget
   * @returns {boolean} Budget match
   */
  matchesBudget(restaurant, budget) {
    const costStr = restaurant['approx_cost(for two people)'] || '0';
    const cost = parseInt(costStr.replace(/[^\d]/g, '')) || 0;
    
    return cost <= budget;
  }

  /**
   * Check if restaurant matches rating
   * @param {Object} restaurant - Restaurant data
   * @param {number} minRating - Minimum rating
   * @returns {boolean} Rating match
   */
  matchesRating(restaurant, minRating) {
    const rateStr = restaurant.rate || '0/5';
    const ratingMatch = rateStr.match(/(\d+\.?\d*)/);
    const rating = ratingMatch ? parseFloat(ratingMatch[1]) : 0;
    
    return rating >= minRating;
  }

  /**
   * Check if restaurant matches cuisine
   * @param {Object} restaurant - Restaurant data
   * @param {string} cuisine - Preferred cuisine
   * @returns {boolean} Cuisine match
   */
  matchesCuisine(restaurant, cuisine) {
    const cuisines = (restaurant.cuisines || '').toLowerCase();
    const userCuisine = cuisine.toLowerCase();
    
    return cuisines.includes(userCuisine);
  }

  /**
   * Calculate restaurant score based on user preferences
   * @param {Object} restaurant - Restaurant data
   * @param {Object} userPreferences - User preferences
   * @returns {number} Score
   */
  calculateScore(restaurant, userPreferences) {
    let score = 0;
    
    // Rating score (0-30 points)
    const rateStr = restaurant.rate || '0/5';
    const ratingMatch = rateStr.match(/(\d+\.?\d*)/);
    const rating = ratingMatch ? parseFloat(ratingMatch[1]) : 0;
    score += Math.min(rating * 6, 30);
    
    // Votes score (0-20 points)
    const votes = parseInt(restaurant.votes) || 0;
    score += Math.min(votes / 100, 20);
    
    // Budget match score (0-25 points)
    const costStr = restaurant['approx_cost(for two people)'] || '0';
    const cost = parseInt(costStr.replace(/[^\d]/g, '')) || 0;
    if (userPreferences.budget && cost <= userPreferences.budget) {
      score += 25;
    }
    
    // Online ordering score (0-10 points)
    if (restaurant.online_order === 'Yes') {
      score += 10;
    }
    
    // Table booking score (0-5 points)
    if (restaurant.book_table === 'Yes') {
      score += 5;
    }
    
    // Location match score (0-10 points)
    if (userPreferences.location && this.matchesLocation(restaurant, userPreferences.location)) {
      score += 10;
    }
    
    return Math.round(score);
  }

  /**
   * Get match reasons for restaurant
   * @param {Object} restaurant - Restaurant data
   * @param {Object} userPreferences - User preferences
   * @returns {Array} Match reasons
   */
  getMatchReasons(restaurant, userPreferences) {
    const reasons = [];
    
    if (userPreferences.location && this.matchesLocation(restaurant, userPreferences.location)) {
      reasons.push(`Located in ${userPreferences.location}`);
    }
    
    if (userPreferences.budget && this.matchesBudget(restaurant, userPreferences.budget)) {
      const costStr = restaurant['approx_cost(for two people)'] || '0';
      reasons.push(`Budget-friendly (₹${costStr} for two people)`);
    }
    
    if (userPreferences.rating && this.matchesRating(restaurant, userPreferences.rating)) {
      reasons.push(`High rating (${restaurant.rate})`);
    }
    
    if (userPreferences.cuisine && this.matchesCuisine(restaurant, userPreferences.cuisine)) {
      reasons.push(`Serves ${userPreferences.cuisine} cuisine`);
    }
    
    if (restaurant.online_order === 'Yes') {
      reasons.push('Online ordering available');
    }
    
    if (restaurant.book_table === 'Yes') {
      reasons.push('Table booking available');
    }
    
    const votes = parseInt(restaurant.votes) || 0;
    if (votes > 100) {
      reasons.push(`Popular (${votes} reviews)`);
    }
    
    return reasons;
  }

  /**
   * Enhance recommendations with LLM
   * @param {Array} restaurants - Scored restaurants
   * @param {Object} userPreferences - User preferences
   * @returns {Promise<Array>} Enhanced recommendations
   */
  async enhanceWithLLM(restaurants, userPreferences) {
    try {
      // Create prompt for LLM
      const prompt = this.createLLMPrompt(restaurants, userPreferences);
      
      // For now, return basic enhancement without actual LLM call
      // In production, this would call Groq, OpenAI, or another LLM service
      return restaurants.map((restaurant, index) => ({
        ...restaurant,
        rank: index + 1,
        llm_explanation: this.generateExplanation(restaurant, userPreferences, index),
        personalized_note: this.generatePersonalizedNote(restaurant, userPreferences),
        recommendation_strength: this.getRecommendationStrength(restaurant, restaurants.length)
      }));
    } catch (error) {
      logger.error('Error enhancing with LLM:', error);
      return restaurants;
    }
  }

  /**
   * Create LLM prompt for recommendations
   * @param {Array} restaurants - Restaurants
   * @param {Object} userPreferences - User preferences
   * @returns {string} LLM prompt
   */
  createLLMPrompt(restaurants, userPreferences) {
    const restaurantSummaries = restaurants.slice(0, 5).map(r => 
      `${r.name}: ${r.cuisines || 'Various cuisine'}, Rating: ${r.rate || 'Not rated'}, Cost: ₹${r['approx_cost(for two people)'] || 'Unknown'}`
    ).join('\n');
    
    return `As a restaurant recommendation expert, please analyze these restaurants and provide personalized recommendations for a user looking for:

Location: ${userPreferences.location || 'Not specified'}
Budget: ₹${userPreferences.budget || 'Not specified'} for two people
Minimum Rating: ${userPreferences.rating || 'Not specified'}/5
Cuisine Preference: ${userPreferences.cuisine || 'Not specified'}

Restaurants to analyze:
${restaurantSummaries}

Please provide:
1. Ranking of restaurants with clear reasoning
2. Personalized explanations for each recommendation
3. Highlight unique features that match user preferences
4. Suggest the best 3 options with detailed explanations

Format your response as structured JSON with rankings and explanations.`;
  }

  /**
   * Generate explanation for restaurant
   * @param {Object} restaurant - Restaurant data
   * @param {Object} userPreferences - User preferences
   * @param {number} index - Restaurant index
   * @returns {string} Explanation
   */
  generateExplanation(restaurant, userPreferences, index) {
    const reasons = this.getMatchReasons(restaurant, userPreferences);
    const costStr = restaurant['approx_cost(for two people)'] || 'Unknown';
    
    let explanation = `#${index + 1} ${restaurant.name} - `;
    
    if (reasons.length > 0) {
      explanation += reasons.join(', ') + '. ';
    }
    
    explanation += `This restaurant offers ${restaurant.cuisines || 'various cuisines'} with a rating of ${restaurant.rate || 'not rated'}. `;
    
    if (costStr !== 'Unknown') {
      explanation += `The average cost for two people is ₹${costStr}, `;
    }
    
    const votes = parseInt(restaurant.votes) || 0;
    explanation += `and has received ${votes} customer reviews.`;
    
    if (restaurant.dish_liked) {
      explanation += ` Popular dishes include ${restaurant.dish_liked}.`;
    }
    
    return explanation;
  }

  /**
   * Generate personalized note
   * @param {Object} restaurant - Restaurant data
   * @param {Object} userPreferences - User preferences
   * @returns {string} Personalized note
   */
  generatePersonalizedNote(restaurant, userPreferences) {
    const notes = [];
    
    if (userPreferences.budget) {
      const costStr = restaurant['approx_cost(for two people)'] || '0';
      const cost = parseInt(costStr.replace(/[^\d]/g, '')) || 0;
      const savings = userPreferences.budget - cost;
      if (savings > 0) {
        notes.push(`You'll save ₹${savings} compared to your budget`);
      }
    }
    
    if (userPreferences.additionalPreferences?.familyFriendly && restaurant.rest_type?.includes('Casual Dining')) {
      notes.push('Great for family dining');
    }
    
    if (userPreferences.additionalPreferences?.quickService && restaurant.online_order === 'Yes') {
      notes.push('Quick online ordering available');
    }
    
    return notes.length > 0 ? notes.join('. ') : 'Recommended based on your preferences';
  }

  /**
   * Get recommendation strength
   * @param {Object} restaurant - Restaurant data
   * @param {number} totalMatches - Total matching restaurants
   * @returns {string} Recommendation strength
   */
  getRecommendationStrength(restaurant, totalMatches) {
    const score = restaurant.score || 0;
    
    if (score >= 80) return 'Strong Match';
    if (score >= 60) return 'Good Match';
    if (score >= 40) return 'Fair Match';
    return 'Possible Match';
  }

  /**
   * Generate search summary
   * @param {Object} userPreferences - User preferences
   * @param {number} matchCount - Number of matches
   * @returns {string} Search summary
   */
  generateSearchSummary(userPreferences, matchCount) {
    const criteria = [];
    
    if (userPreferences.location) criteria.push(`Location: ${userPreferences.location}`);
    if (userPreferences.budget) criteria.push(`Budget: ₹${userPreferences.budget}`);
    if (userPreferences.rating) criteria.push(`Min Rating: ${userPreferences.rating}/5`);
    if (userPreferences.cuisine) criteria.push(`Cuisine: ${userPreferences.cuisine}`);
    
    const criteriaText = criteria.length > 0 ? criteria.join(', ') : 'No specific criteria';
    
    return `Found ${matchCount} restaurants matching ${criteriaText}`;
  }
}

module.exports = RestaurantRecommendationService;
