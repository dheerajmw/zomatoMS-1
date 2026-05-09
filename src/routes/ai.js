const express = require('express');
const GroqService = require('../services/groqService');
const { asyncHandler } = require('../middleware/errorHandler');
const { authenticate } = require('../middleware/auth');
const {
  validateAIRecommendationRequest,
  validateAIChatRequest,
  validateContentGenerationRequest,
  validateSentimentAnalysisRequest
} = require('../middleware/aiValidation');

const router = express.Router();
const groqService = new GroqService();

/**
 * @swagger
 * components:
 *   schemas:
 *     AIRecommendationRequest:
 *       type: object
 *       required:
 *         - userPreferences
 *       properties:
 *         userPreferences:
 *           type: object
 *           properties:
 *             cuisinePreferences:
 *               type: array
 *               items:
 *                 type: string
 *             dietaryRestrictions:
 *               type: array
 *               items:
 *                 type: string
 *             priceRange:
 *               type: string
 *               enum: [budget, moderate, expensive]
 *             location:
 *               type: string
 *             minRating:
 *               type: number
 *               minimum: 1
 *               maximum: 5
 *         availableRestaurants:
 *           type: array
 *           items:
 *             type: object
 *     
 *     AIRecommendationResponse:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *         message:
 *           type: string
 *         data:
 *           type: object
 *           properties:
 *             recommendations:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   restaurant:
 *                     type: object
 *                   reason:
 *                     type: string
 *                   confidence:
 *                     type: number
 *             explanation:
 *               type: string
 *             fallback:
 *               type: boolean
 */

/**
 * @swagger
 * /api/ai/recommendations:
 *   post:
 *     summary: Get AI-powered restaurant recommendations
 *     tags: [AI Services]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/AIRecommendationRequest'
 *     responses:
 *       200:
 *         description: Recommendations generated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AIRecommendationResponse'
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post('/recommendations', authenticate, validateAIRecommendationRequest, asyncHandler(async (req, res) => {
  const { userPreferences, availableRestaurants = [] } = req.body;

  const recommendations = await groqService.generateRestaurantRecommendations(
    userPreferences,
    availableRestaurants
  );

  res.json({
    success: true,
    message: 'Recommendations generated successfully',
    data: recommendations
  });
}));

/**
 * @swagger
 * /api/ai/search-enhance:
 *   post:
 *     summary: Enhance food search with AI
 *     tags: [AI Services]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - searchQuery
 *             properties:
 *               searchQuery:
 *                 type: string
 *                 example: "I want spicy Italian pasta for dinner"
 *               userContext:
 *                 type: object
 *                 properties:
 *                   location:
 *                     type: string
 *                   preferences:
 *                     type: object
 *     responses:
 *       200:
 *         description: Search enhanced successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 data:
 *                   type: object
 *                   properties:
 *                     searchTerms:
 *                       type: array
 *                       items:
 *                         type: string
 *                     filters:
 *                       type: object
 *                     explanation:
 *                       type: string
 *                     fallback:
 *                       type: boolean
 */
router.post('/search-enhance', authenticate, asyncHandler(async (req, res) => {
  const { searchQuery, userContext = {} } = req.body;

  if (!searchQuery) {
    return res.status(400).json({
      error: 'Validation Error',
      message: 'Search query is required'
    });
  }

  const searchEnhancement = await groqService.enhanceFoodSearch(searchQuery, userContext);

  res.json({
    success: true,
    message: 'Search enhanced successfully',
    data: searchEnhancement
  });
}));

/**
 * @swagger
 * /api/ai/chat:
 *   post:
 *     summary: Chat with AI assistant
 *     tags: [AI Services]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - message
 *             properties:
 *               message:
 *                 type: string
 *                 example: "Where is my order?"
 *               conversationHistory:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     role:
 *                       type: string
 *                     content:
 *                       type: string
 *     responses:
 *       200:
 *         description: Chat response generated
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 data:
 *                   type: object
 *                   properties:
 *                     response:
 *                       type: string
 *                     timestamp:
 *                       type: string
 */
router.post('/chat', authenticate, validateAIChatRequest, asyncHandler(async (req, res) => {
  const { message, conversationHistory = [] } = req.body;

  const aiResponse = await groqService.chatWithAssistant(message, conversationHistory);

  res.json({
    success: true,
    message: 'Chat response generated',
    data: {
      response: aiResponse,
      timestamp: new Date().toISOString()
    }
  });
}));

/**
 * @swagger
 * /api/ai/content/generate:
 *   post:
 *     summary: Generate restaurant content with AI
 *     tags: [AI Services]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - restaurantInfo
 *             properties:
 *               restaurantInfo:
 *                 type: object
 *                 properties:
 *                   name:
 *                     type: string
 *                   cuisineType:
 *                     type: string
 *                   location:
 *                     type: string
 *                   rating:
 *                     type: number
 *                   specialties:
 *                     type: array
 *                     items:
 *                       type: string
 *               contentType:
 *                 type: string
 *                 enum: [description, tagline, menu_highlight]
 *                 default: description
 *     responses:
 *       200:
 *         description: Content generated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 data:
 *                   type: object
 *                   properties:
 *                     content:
 *                       type: string
 *                     contentType:
 *                       type: string
 *                     fallback:
 *                       type: boolean
 */
router.post('/content/generate', authenticate, validateContentGenerationRequest, asyncHandler(async (req, res) => {
  const { restaurantInfo, contentType = 'description' } = req.body;

  const content = await groqService.generateRestaurantContent(restaurantInfo, contentType);

  res.json({
    success: true,
    message: 'Content generated successfully',
    data: {
      content,
      contentType,
      fallback: content.includes('AI content generation is currently unavailable')
    }
  });
}));

/**
 * @swagger
 * /api/ai/sentiment/analyze:
 *   post:
 *     summary: Analyze sentiment of reviews
 *     tags: [AI Services]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - reviews
 *             properties:
 *               reviews:
 *                 type: array
 *                 items:
 *                   type: string
 *                 example: ["Great food and service!", "Slow delivery but food was good"]
 *     responses:
 *       200:
 *         description: Sentiment analysis completed
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 data:
 *                   type: object
 *                   properties:
 *                     sentiment:
 *                       type: number
 *                     positive:
 *                       type: array
 *                       items:
 *                         type: string
 *                     negative:
 *                       type: array
 *                       items:
 *                         type: string
 *                     themes:
 *                       type: array
 *                       items:
 *                         type: string
 *                     fallback:
 *                       type: boolean
 */
router.post('/sentiment/analyze', authenticate, validateSentimentAnalysisRequest, asyncHandler(async (req, res) => {
  const { reviews } = req.body;

  if (!Array.isArray(reviews) || reviews.length === 0) {
    return res.status(400).json({
      error: 'Validation Error',
      message: 'Reviews array is required and cannot be empty'
    });
  }

  const analysis = await groqService.analyzeReviewSentiment(reviews);

  res.json({
    success: true,
    message: 'Sentiment analysis completed',
    data: analysis
  });
}));

/**
 * @swagger
 * /api/ai/menu/optimize:
 *   post:
 *     summary: Get menu optimization suggestions
 *     tags: [AI Services]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - menuData
 *             properties:
 *               menuData:
 *                 type: object
 *                 properties:
 *                   items:
 *                     type: array
 *                     items:
 *                       type: object
 *                       properties:
 *                         name:
 *                           type: string
 *                         price:
 *                           type: number
 *                         orders:
 *                           type: number
 *                         rating:
 *                           type: number
 *                   performance:
 *                     type: object
 *                     properties:
 *                       totalOrders:
 *                         type: number
 *                       averageRating:
 *                         type: number
 *     responses:
 *       200:
 *         description: Menu optimization suggestions generated
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 data:
 *                   type: object
 *                   properties:
 *                     suggestions:
 *                       type: array
 *                       items:
 *                         type: string
 *                     improvements:
 *                       type: array
 *                       items:
 *                         type: string
 *                     fallback:
 *                       type: boolean
 */
router.post('/menu/optimize', authenticate, asyncHandler(async (req, res) => {
  const { menuData } = req.body;

  if (!menuData) {
    return res.status(400).json({
      error: 'Validation Error',
      message: 'Menu data is required'
    });
  }

  const optimization = await groqService.generateMenuOptimization(menuData);

  res.json({
    success: true,
    message: 'Menu optimization suggestions generated',
    data: optimization
  });
}));

/**
 * @swagger
 * /api/ai/status:
 *   get:
 *     summary: Get AI service status and configuration
 *     tags: [AI Services]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: AI service status retrieved
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 data:
 *                   type: object
 *                   properties:
 *                     configured:
 *                       type: boolean
 *                     model:
 *                       type: string
 *                     maxTokens:
 *                       type: number
 *                     temperature:
 *                       type: number
 *                     features:
 *                       type: object
 */
router.get('/status', authenticate, asyncHandler(async (req, res) => {
  const status = groqService.getStatus();

  res.json({
    success: true,
    message: 'AI service status retrieved',
    data: status
  });
}));

module.exports = router;
