const Groq = require('groq-sdk');
const logger = require('../utils/logger');

class GroqService {
  constructor() {
    this.client = new Groq({
      apiKey: process.env.GROQ_API_KEY,
    });
    
    this.config = {
      model: process.env.GROQ_MODEL || 'llama3-70b-8192',
      maxTokens: parseInt(process.env.GROQ_MAX_TOKENS) || 4096,
      temperature: parseFloat(process.env.GROQ_TEMPERATURE) || 0.7,
    };

    this.isConfigured = !!process.env.GROQ_API_KEY;
    
    if (!this.isConfigured) {
      logger.warn('Groq API key not configured. LLM features will be disabled.');
    }
  }

  /**
   * Generate restaurant recommendations based on user preferences
   * @param {Object} userPreferences - User preferences and context
   * @param {Array} availableRestaurants - List of available restaurants
   * @returns {Promise<Object>} - Recommended restaurants with explanations
   */
  async generateRestaurantRecommendations(userPreferences, availableRestaurants = []) {
    if (!this.isConfigured) {
      return this.getFallbackRecommendations(userPreferences, availableRestaurants);
    }

    try {
      const prompt = this.buildRecommendationPrompt(userPreferences, availableRestaurants);
      
      const response = await this.client.chat.completions.create({
        messages: [
          {
            role: 'system',
            content: `You are a food recommendation expert for a food delivery platform. 
            Provide personalized restaurant recommendations based on user preferences.
            Consider cuisine type, dietary restrictions, price range, location, and past orders.
            Return recommendations in JSON format with explanations.`
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        model: this.config.model,
        max_tokens: this.config.maxTokens,
        temperature: this.config.temperature,
      });

      const recommendations = this.parseRecommendations(response.choices[0].message.content);
      
      logger.info(`Generated ${recommendations.recommendations?.length || 0} restaurant recommendations`);
      
      return recommendations;
    } catch (error) {
      logger.error('Error generating restaurant recommendations:', error);
      return this.getFallbackRecommendations(userPreferences, availableRestaurants);
    }
  }

  /**
   * Generate AI-powered food search results
   * @param {string} searchQuery - Natural language search query
   * @param {Object} userContext - User context and preferences
   * @returns {Promise<Object>} - Enhanced search results
   */
  async enhanceFoodSearch(searchQuery, userContext = {}) {
    if (!this.isConfigured) {
      return this.getFallbackSearchResults(searchQuery);
    }

    try {
      const prompt = this.buildSearchPrompt(searchQuery, userContext);
      
      const response = await this.client.chat.completions.create({
        messages: [
          {
            role: 'system',
            content: `You are a food search expert. Analyze the user's natural language query and extract:
            - Food items/cuisine types
            - Dietary preferences/restrictions
            - Price range indicators
            - Meal type (breakfast, lunch, dinner, snack)
            - Location preferences
            Return structured JSON with extracted parameters and suggested search terms.`
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        model: this.config.model,
        max_tokens: 1000,
        temperature: 0.3,
      });

      const searchEnhancement = this.parseSearchResults(response.choices[0].message.content);
      
      logger.info(`Enhanced search query: "${searchQuery}"`);
      
      return searchEnhancement;
    } catch (error) {
      logger.error('Error enhancing food search:', error);
      return this.getFallbackSearchResults(searchQuery);
    }
  }

  /**
   * Generate restaurant description/content
   * @param {Object} restaurantInfo - Restaurant information
   * @param {string} contentType - Type of content to generate
   * @returns {Promise<string>} - Generated content
   */
  async generateRestaurantContent(restaurantInfo, contentType = 'description') {
    if (!this.isConfigured || !process.env.ENABLE_CONTENT_GENERATION) {
      return this.getFallbackContent(restaurantInfo, contentType);
    }

    try {
      const prompt = this.buildContentPrompt(restaurantInfo, contentType);
      
      const response = await this.client.chat.completions.create({
        messages: [
          {
            role: 'system',
            content: `You are a creative content writer for restaurants. Generate engaging, 
            appetizing, and accurate content that makes people want to visit the restaurant.
            Focus on atmosphere, signature dishes, and unique selling points.`
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        model: this.config.model,
        max_tokens: 800,
        temperature: 0.8,
      });

      const content = response.choices[0].message.content.trim();
      
      logger.info(`Generated ${contentType} for restaurant: ${restaurantInfo.name}`);
      
      return content;
    } catch (error) {
      logger.error('Error generating restaurant content:', error);
      return this.getFallbackContent(restaurantInfo, contentType);
    }
  }

  /**
   * Analyze sentiment of reviews
   * @param {Array} reviews - Array of review texts
   * @returns {Promise<Object>} - Sentiment analysis results
   */
  async analyzeReviewSentiment(reviews) {
    if (!this.isConfigured || !process.env.ENABLE_SENTIMENT_ANALYSIS) {
      return this.getFallbackSentimentAnalysis(reviews);
    }

    try {
      const reviewsText = reviews.join('\n---\n');
      
      const response = await this.client.chat.completions.create({
        messages: [
          {
            role: 'system',
            content: `You are a sentiment analysis expert. Analyze restaurant reviews and provide:
            - Overall sentiment score (0-100)
            - Positive aspects mentioned
            - Negative aspects mentioned
            - Common themes
            Return results in JSON format.`
          },
          {
            role: 'user',
            content: `Analyze the sentiment of these restaurant reviews:\n\n${reviewsText}`
          }
        ],
        model: this.config.model,
        max_tokens: 1000,
        temperature: 0.2,
      });

      const analysis = this.parseSentimentAnalysis(response.choices[0].message.content);
      
      logger.info(`Analyzed sentiment for ${reviews.length} reviews`);
      
      return analysis;
    } catch (error) {
      logger.error('Error analyzing review sentiment:', error);
      return this.getFallbackSentimentAnalysis(reviews);
    }
  }

  /**
   * Chat with AI assistant for customer support
   * @param {string} message - User message
   * @param {Array} conversationHistory - Previous conversation history
   * @returns {Promise<string>} - AI response
   */
  async chatWithAssistant(message, conversationHistory = []) {
    if (!this.isConfigured || !process.env.ENABLE_CHATBOT) {
      return this.getFallbackChatResponse(message);
    }

    try {
      const messages = [
        {
          role: 'system',
          content: `You are a helpful customer service assistant for a food delivery platform called Zomato MS.
          Help users with:
          - Order tracking and issues
          - Restaurant recommendations
          - Account management
          - Payment problems
          - General food delivery questions
          Be friendly, professional, and concise.`
        },
        ...conversationHistory.slice(-10), // Keep last 10 messages for context
        {
          role: 'user',
          content: message
        }
      ];

      const response = await this.client.chat.completions.create({
        messages,
        model: this.config.model,
        max_tokens: 500,
        temperature: 0.7,
      });

      const aiResponse = response.choices[0].message.content.trim();
      
      logger.info(`Chat interaction: User: "${message.substring(0, 50)}..."`);
      
      return aiResponse;
    } catch (error) {
      logger.error('Error in chat assistant:', error);
      return this.getFallbackChatResponse(message);
    }
  }

  /**
   * Generate menu optimization suggestions
   * @param {Object} menuData - Menu data and performance metrics
   * @returns {Promise<Object>} - Optimization suggestions
   */
  async generateMenuOptimization(menuData) {
    if (!this.isConfigured) {
      return this.getFallbackMenuOptimization(menuData);
    }

    try {
      const prompt = this.buildMenuOptimizationPrompt(menuData);
      
      const response = await this.client.chat.completions.create({
        messages: [
          {
            role: 'system',
            content: `You are a restaurant menu optimization expert. Analyze menu performance data and provide:
            - Popular items to highlight
            - Underperforming items to improve or remove
            - Pricing suggestions
            - Menu organization recommendations
            - Seasonal item suggestions
            Return actionable insights in JSON format.`
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        model: this.config.model,
        max_tokens: 1500,
        temperature: 0.5,
      });

      const optimization = this.parseMenuOptimization(response.choices[0].message.content);
      
      logger.info(`Generated menu optimization for restaurant`);
      
      return optimization;
    } catch (error) {
      logger.error('Error generating menu optimization:', error);
      return this.getFallbackMenuOptimization(menuData);
    }
  }

  // Helper methods for building prompts
  buildRecommendationPrompt(userPreferences, restaurants) {
    return `User Preferences:
    - Name: ${userPreferences.name || 'Guest'}
    - Cuisine Preferences: ${userPreferences.cuisinePreferences || 'Not specified'}
    - Dietary Restrictions: ${userPreferences.dietaryRestrictions || 'None'}
    - Price Range: ${userPreferences.priceRange || 'Not specified'}
    - Location: ${userPreferences.location || 'Not specified'}
    - Past Orders: ${JSON.stringify(userPreferences.pastOrders || [])}
    - Rating Preference: ${userPreferences.minRating || 'Not specified'}

    Available Restaurants: ${JSON.stringify(restaurants.slice(0, 10))}

    Please provide 3-5 personalized restaurant recommendations with explanations for each choice.`;
  }

  buildSearchPrompt(searchQuery, userContext) {
    return `Search Query: "${searchQuery}"
    User Context:
    - Location: ${userContext.location || 'Not specified'}
    - Past Preferences: ${JSON.stringify(userContext.preferences || {})}
    - Current Time: ${new Date().toLocaleString()}

    Analyze this query and extract structured search parameters.`;
  }

  buildContentPrompt(restaurantInfo, contentType) {
    const baseInfo = `
    Restaurant Name: ${restaurantInfo.name}
    Cuisine Type: ${restaurantInfo.cuisineType || 'Not specified'}
    Location: ${restaurantInfo.location || 'Not specified'}
    Rating: ${restaurantInfo.rating || 'Not specified'}
    Specialties: ${restaurantInfo.specialties || 'Not specified'}
    `;

    switch (contentType) {
      case 'description':
        return `${baseInfo}\n\nGenerate a compelling restaurant description (150-200 words) that highlights the atmosphere, cuisine, and what makes it special.`;
      case 'tagline':
        return `${baseInfo}\n\nGenerate a catchy tagline or slogan for this restaurant (under 50 characters).`;
      case 'menu_highlight':
        return `${baseInfo}\n\nWrite about the signature dishes and menu highlights (100-150 words).`;
      default:
        return `${baseInfo}\n\nGenerate engaging content for this restaurant.`;
    }
  }

  buildMenuOptimizationPrompt(menuData) {
    return `Menu Performance Data:
    ${JSON.stringify(menuData, null, 2)}

    Please analyze this menu data and provide optimization recommendations.`;
  }

  // Helper methods for parsing responses
  parseRecommendations(content) {
    try {
      // Try to parse as JSON first
      if (content.includes('{')) {
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          return JSON.parse(jsonMatch[0]);
        }
      }
      
      // Fallback to text parsing
      return {
        recommendations: [],
        explanation: content
      };
    } catch (error) {
      logger.error('Error parsing recommendations:', error);
      return { recommendations: [], explanation: content };
    }
  }

  parseSearchResults(content) {
    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
      return { searchTerms: [content], filters: {} };
    } catch (error) {
      logger.error('Error parsing search results:', error);
      return { searchTerms: [content], filters: {} };
    }
  }

  parseSentimentAnalysis(content) {
    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
      return { sentiment: 50, positive: [], negative: [], themes: [] };
    } catch (error) {
      logger.error('Error parsing sentiment analysis:', error);
      return { sentiment: 50, positive: [], negative: [], themes: [] };
    }
  }

  parseMenuOptimization(content) {
    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
      return { suggestions: [], improvements: [] };
    } catch (error) {
      logger.error('Error parsing menu optimization:', error);
      return { suggestions: [], improvements: [] };
    }
  }

  // Fallback methods when Groq is not available
  getFallbackRecommendations(userPreferences, restaurants) {
    const recommendations = restaurants.slice(0, 3).map(restaurant => ({
      restaurant,
      reason: 'Popular choice in your area',
      confidence: 0.7
    }));

    return {
      recommendations,
      explanation: 'AI recommendations are currently unavailable. Showing popular options.',
      fallback: true
    };
  }

  getFallbackSearchResults(searchQuery) {
    return {
      searchTerms: [searchQuery],
      filters: {},
      explanation: 'AI search enhancement is currently unavailable.',
      fallback: true
    };
  }

  getFallbackContent(restaurantInfo, contentType) {
    switch (contentType) {
      case 'description':
        return `Welcome to ${restaurantInfo.name}, your destination for delicious ${restaurantInfo.cuisineType || 'food'} cuisine.`;
      case 'tagline':
        return `Great ${restaurantInfo.cuisineType || 'food'} at ${restaurantInfo.name}`;
      default:
        return `${restaurantInfo.name} - Quality ${restaurantInfo.cuisineType || 'food'} cuisine.`;
    }
  }

  getFallbackSentimentAnalysis(reviews) {
    return {
      sentiment: 70,
      positive: ['Good service', 'Tasty food'],
      negative: ['Slow delivery'],
      themes: ['Service', 'Food Quality'],
      fallback: true
    };
  }

  getFallbackChatResponse(message) {
    const responses = [
      "I'm here to help! How can I assist you with your food delivery needs?",
      "I'd be happy to help you. What would you like to know?",
      "Thank you for contacting us. How can I help you today?"
    ];
    
    return responses[Math.floor(Math.random() * responses.length)];
  }

  getFallbackMenuOptimization(menuData) {
    return {
      suggestions: ['Highlight popular items', 'Add seasonal specials'],
      improvements: ['Optimize pricing', 'Improve descriptions'],
      fallback: true
    };
  }

  /**
   * Check if Groq service is available and configured
   * @returns {boolean}
   */
  isAvailable() {
    return this.isConfigured;
  }

  /**
   * Get configuration status
   * @returns {Object}
   */
  getStatus() {
    return {
      configured: this.isConfigured,
      model: this.config.model,
      maxTokens: this.config.maxTokens,
      temperature: this.config.temperature,
      features: {
        recommendations: process.env.ENABLE_AI_RECOMMENDATIONS === 'true',
        chatbot: process.env.ENABLE_CHATBOT === 'true',
        contentGeneration: process.env.ENABLE_CONTENT_GENERATION === 'true',
        sentimentAnalysis: process.env.ENABLE_SENTIMENT_ANALYSIS === 'true'
      }
    };
  }
}

module.exports = GroqService;
