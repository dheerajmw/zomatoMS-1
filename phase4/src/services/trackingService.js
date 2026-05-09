const DeliveryTracking = require('../models/DeliveryTracking');
const DeliveryAssignment = require('../models/DeliveryAssignment');
const DeliveryPartner = require('../models/DeliveryPartner');
const logger = require('../utils/logger');
const { Client } = require('@googlemaps/google-maps-services-js');
const { Server } = require('socket.io');
const Redis = require('redis');

class TrackingService {
  constructor() {
    this.trackingModel = new DeliveryTracking();
    this.assignmentModel = new DeliveryAssignment();
    this.partnerModel = new DeliveryPartner();
    this.mapsClient = new Client({});
    this.io = null;
    this.redis = null;
    this.connectedClients = new Map();
    this.activeTracking = new Map();
  }

  /**
   * Initialize the tracking service
   * @param {Object} server - HTTP server instance
   */
  initialize(server) {
    try {
      // Initialize Socket.IO
      this.io = new Server(server, {
        cors: {
          origin: process.env.WEBSOCKET_CORS_ORIGIN?.split(',') || ['http://localhost:3000'],
          credentials: true
        }
      });

      // Initialize Redis for real-time data
      this.redis = Redis.createClient({
        host: process.env.REDIS_HOST || 'localhost',
        port: process.env.REDIS_PORT || 6379,
        password: process.env.REDIS_PASSWORD || undefined
      });

      this.redis.connect().catch(err => {
        logger.error('Redis connection failed:', err);
      });

      this.setupSocketHandlers();
      this.startLocationCleanup();
      
      logger.info('Tracking service initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize tracking service:', error);
      throw error;
    }
  }

  /**
   * Setup Socket.IO event handlers
   */
  setupSocketHandlers() {
    this.io.on('connection', (socket) => {
      logger.info('Client connected to tracking service', { socket_id: socket.id });

      // Handle partner connection
      socket.on('partner_connect', async (data) => {
        await this.handlePartnerConnect(socket, data);
      });

      // Handle location updates
      socket.on('location_update', async (data) => {
        await this.handleLocationUpdate(socket, data);
      });

      // Handle customer tracking request
      socket.on('track_order', async (data) => {
        await this.handleOrderTracking(socket, data);
      });

      // Handle restaurant tracking request
      socket.on('track_partner', async (data) => {
        await this.handlePartnerTracking(socket, data);
      });

      // Handle disconnection
      socket.on('disconnect', () => {
        this.handleDisconnect(socket);
      });

      // Handle errors
      socket.on('error', (error) => {
        logger.error('Socket error:', { socket_id: socket.id, error });
      });
    });
  }

  /**
   * Handle partner connection
   * @param {Object} socket - Socket instance
   * @param {Object} data - Connection data
   */
  async handlePartnerConnect(socket, data) {
    try {
      const { partner_id, token, device_info } = data;

      // Validate partner
      const partner = await this.partnerModel.findById(partner_id);
      if (!partner) {
        socket.emit('error', { message: 'Partner not found' });
        return;
      }

      // Store client connection
      this.connectedClients.set(socket.id, {
        type: 'partner',
        partner_id,
        socket,
        connected_at: new Date(),
        device_info
      });

      // Join partner room
      socket.join(`partner_${partner_id}`);

      // Update partner status to online
      await this.partnerModel.updateAvailabilityStatus(partner_id, 'online', {
        device_token: device_info?.device_token
      });

      // Send connection confirmation
      socket.emit('connected', {
        message: 'Connected to tracking service',
        partner_id
      });

      logger.info('Partner connected to tracking', {
        socket_id: socket.id,
        partner_id
      });
    } catch (error) {
      logger.error('Error handling partner connect:', error);
      socket.emit('error', { message: 'Connection failed' });
    }
  }

  /**
   * Handle location update
   * @param {Object} socket - Socket instance
   * @param {Object} data - Location data
   */
  async handleLocationUpdate(socket, data) {
    try {
      const { latitude, longitude, accuracy, speed, heading, battery_level, timestamp } = data;
      const client = this.connectedClients.get(socket.id);

      if (!client || client.type !== 'partner') {
        socket.emit('error', { message: 'Unauthorized' });
        return;
      }

      // Get active assignments for partner
      const activeAssignments = await this.assignmentModel.getActiveAssignments(client.partner_id);
      
      if (activeAssignments.length === 0) {
        socket.emit('error', { message: 'No active assignments' });
        return;
      }

      // Validate location
      const validation = await this.trackingModel.validateLocation({
        latitude,
        longitude,
        accuracy,
        speed,
        battery_level
      });

      // Create tracking record for each active assignment
      const trackingRecords = await Promise.all(
        activeAssignments.map(async (assignment) => {
          const trackingData = {
            assignment_id: assignment.assignment_id,
            partner_id: client.partner_id,
            order_id: assignment.order_id,
            latitude,
            longitude,
            accuracy,
            speed,
            heading,
            battery_level,
            device_type: client.device_info?.device_type || 'mobile',
            device_id: client.device_info?.device_id,
            is_valid_location: validation.is_valid,
            validation_status: validation.validation_status,
            confidence_score: validation.confidence_score,
            event_type: 'location_update',
            tracking_metadata: {
              socket_id: socket.id,
              timestamp: timestamp || new Date().toISOString()
            }
          };

          return await this.trackingModel.create(trackingData);
        })
      );

      // Update partner location in database
      await this.partnerModel.updateLocation(client.partner_id, {
        latitude,
        longitude,
        accuracy,
        speed,
        heading,
        battery_level,
        device_token: client.device_info?.device_token
      });

      // Update assignment locations
      await Promise.all(
        activeAssignments.map(async (assignment) => {
          await this.assignmentModel.updateLocation(assignment.assignment_id, {
            latitude,
            longitude,
            route_coordinates: [...(assignment.route_coordinates || []), { lat: latitude, lng: longitude }]
          });
        })
      );

      // Broadcast location to tracking clients
      await this.broadcastLocationUpdate(client.partner_id, activeAssignments, {
        latitude,
        longitude,
        accuracy,
        speed,
        heading,
        battery_level,
        timestamp: timestamp || new Date().toISOString()
      });

      // Store in Redis for real-time access
      await this.storeLocationInRedis(client.partner_id, {
        latitude,
        longitude,
        accuracy,
        speed,
        heading,
        battery_level,
        timestamp: timestamp || new Date().toISOString()
      });

      // Send confirmation
      socket.emit('location_updated', {
        message: 'Location updated successfully',
        tracking_count: trackingRecords.length
      });

      logger.debug('Location update processed', {
        socket_id: socket.id,
        partner_id: client.partner_id,
        assignments_count: activeAssignments.length
      });
    } catch (error) {
      logger.error('Error handling location update:', error);
      socket.emit('error', { message: 'Location update failed' });
    }
  }

  /**
   * Handle order tracking request
   * @param {Object} socket - Socket instance
   * @param {Object} data - Tracking request data
   */
  async handleOrderTracking(socket, data) {
    try {
      const { order_id, customer_id } = data;

      // Get assignment for order
      const assignments = await this.assignmentModel.findByOrderId(order_id);
      const activeAssignment = assignments.find(a => ['accepted', 'en_route_to_restaurant', 'at_restaurant', 'picked_up', 'en_route_to_customer', 'at_customer'].includes(a.status));

      if (!activeAssignment) {
        socket.emit('tracking_error', { message: 'No active delivery for this order' });
        return;
      }

      // Store tracking client
      this.connectedClients.set(socket.id, {
        type: 'customer',
        order_id,
        customer_id,
        socket,
        connected_at: new Date()
      });

      // Join order room
      socket.join(`order_${order_id}`);

      // Get current location
      const currentLocation = await this.trackingModel.getLatestByAssignmentId(activeAssignment.assignment_id);

      // Get tracking route
      const route = await this.trackingModel.getRoute(activeAssignment.assignment_id);

      // Send current tracking data
      socket.emit('tracking_started', {
        assignment_id: activeAssignment.assignment_id,
        partner_id: activeAssignment.partner_id,
        current_location: currentLocation,
        route,
        status: activeAssignment.status
      });

      logger.info('Customer started tracking order', {
        socket_id: socket.id,
        order_id,
        assignment_id: activeAssignment.assignment_id
      });
    } catch (error) {
      logger.error('Error handling order tracking:', error);
      socket.emit('tracking_error', { message: 'Tracking failed' });
    }
  }

  /**
   * Handle partner tracking request
   * @param {Object} socket - Socket instance
   * @param {Object} data - Tracking request data
   */
  async handlePartnerTracking(socket, data) {
    try {
      const { partner_id, restaurant_id } = data;

      // Validate partner
      const partner = await this.partnerModel.findById(partner_id);
      if (!partner) {
        socket.emit('tracking_error', { message: 'Partner not found' });
        return;
      }

      // Store tracking client
      this.connectedClients.set(socket.id, {
        type: 'restaurant',
        partner_id,
        restaurant_id,
        socket,
        connected_at: new Date()
      });

      // Join partner room
      socket.join(`partner_${partner_id}`);

      // Get current location
      const currentLocation = await this.trackingModel.getLatestByPartnerId(partner_id);

      // Get active assignments
      const activeAssignments = await this.assignmentModel.getActiveAssignments(partner_id);

      // Send current tracking data
      socket.emit('partner_tracking_started', {
        partner_id,
        current_location,
        active_assignments: activeAssignments.length,
        availability_status: partner.availability_status
      });

      logger.info('Restaurant started tracking partner', {
        socket_id: socket.id,
        partner_id,
        restaurant_id
      });
    } catch (error) {
      logger.error('Error handling partner tracking:', error);
      socket.emit('tracking_error', { message: 'Tracking failed' });
    }
  }

  /**
   * Handle client disconnection
   * @param {Object} socket - Socket instance
   */
  async handleDisconnect(socket) {
    try {
      const client = this.connectedClients.get(socket.id);
      
      if (client) {
        // Update partner status if it's a partner
        if (client.type === 'partner') {
          await this.partnerModel.updateAvailabilityStatus(client.partner_id, 'offline');
        }

        // Remove from tracking
        this.connectedClients.delete(socket.id);

        logger.info('Client disconnected from tracking', {
          socket_id: socket.id,
          client_type: client.type,
          partner_id: client.partner_id
        });
      }
    } catch (error) {
      logger.error('Error handling disconnect:', error);
    }
  }

  /**
   * Broadcast location update to tracking clients
   * @param {string} partnerId - Partner ID
   * @param {Array} assignments - Active assignments
   * @param {Object} locationData - Location data
   */
  async broadcastLocationUpdate(partnerId, assignments, locationData) {
    try {
      // Broadcast to order tracking clients
      for (const assignment of assignments) {
        this.io.to(`order_${assignment.order_id}`).emit('location_update', {
          assignment_id: assignment.assignment_id,
          partner_id,
          location: locationData,
          status: assignment.status,
          timestamp: new Date().toISOString()
        });
      }

      // Broadcast to restaurant tracking clients
      this.io.to(`partner_${partnerId}`).emit('partner_location_update', {
        partner_id,
        location: locationData,
        active_assignments: assignments.length,
        timestamp: new Date().toISOString()
      });

      // Store in Redis for API access
      await this.redis.setEx(
        `partner_location:${partnerId}`,
        300, // 5 minutes TTL
        JSON.stringify({
          ...locationData,
          active_assignments: assignments.length,
          timestamp: new Date().toISOString()
        })
      );
    } catch (error) {
      logger.error('Error broadcasting location update:', error);
    }
  }

  /**
   * Store location in Redis
   * @param {string} partnerId - Partner ID
   * @param {Object} locationData - Location data
   */
  async storeLocationInRedis(partnerId, locationData) {
    try {
      await this.redis.setEx(
        `partner_location:${partnerId}`,
        300, // 5 minutes TTL
        JSON.stringify(locationData)
      );
    } catch (error) {
      logger.error('Error storing location in Redis:', error);
    }
  }

  /**
   * Get current partner location
   * @param {string} partnerId - Partner ID
   * @returns {Promise<Object|null>} Location data
   */
  async getPartnerLocation(partnerId) {
    try {
      // Try Redis first
      const redisData = await this.redis.get(`partner_location:${partnerId}`);
      if (redisData) {
        return JSON.parse(redisData);
      }

      // Fallback to database
      const location = await this.trackingModel.getLatestByPartnerId(partnerId);
      return location;
    } catch (error) {
      logger.error('Error getting partner location:', error);
      return null;
    }
  }

  /**
   * Get order tracking data
   * @param {string} orderId - Order ID
   * @returns {Promise<Object>} Tracking data
   */
  async getOrderTracking(orderId) {
    try {
      const assignments = await this.assignmentModel.findByOrderId(orderId);
      const activeAssignment = assignments.find(a => ['accepted', 'en_route_to_restaurant', 'at_restaurant', 'picked_up', 'en_route_to_customer', 'at_customer'].includes(a.status));

      if (!activeAssignment) {
        return null;
      }

      const currentLocation = await this.trackingModel.getLatestByAssignmentId(activeAssignment.assignment_id);
      const route = await this.trackingModel.getRoute(activeAssignment.assignment_id);
      const events = await this.trackingModel.getEvents(activeAssignment.assignment_id);

      return {
        assignment_id: activeAssignment.assignment_id,
        partner_id: activeAssignment.partner_id,
        status: activeAssignment.status,
        current_location,
        route,
        events,
        assigned_at: activeAssignment.assigned_at,
        picked_up_at: activeAssignment.picked_up_at,
        delivered_at: activeAssignment.delivered_at
      };
    } catch (error) {
      logger.error('Error getting order tracking:', error);
      throw error;
    }
  }

  /**
   * Calculate route optimization
   * @param {Array} waypoints - Waypoints
   * @param {Object} options - Options
   * @returns {Promise<Object>} Optimized route
   */
  async calculateOptimizedRoute(waypoints, options = {}) {
    try {
      if (!process.env.GOOGLE_MAPS_API_KEY) {
        throw new Error('Google Maps API key not configured');
      }

      const request = {
        origin: waypoints[0],
        destination: waypoints[waypoints.length - 1],
        waypoints: waypoints.slice(1, -1).map(wp => ({ location: wp })),
        optimize: true,
        mode: 'driving',
        ...options
      };

      const response = await this.mapsClient.directions({
        params: request
      });

      if (response.data.status !== 'OK') {
        throw new Error(`Route optimization failed: ${response.data.status}`);
      }

      const route = response.data.routes[0];
      const optimizedWaypoints = route.waypoints.map((wp, index) => ({
        location: wp.location,
        order: index + 1
      }));

      return {
        optimized_waypoints,
        total_distance: route.legs.reduce((sum, leg) => sum + leg.distance.value, 0),
        total_duration: route.legs.reduce((sum, leg) => sum + leg.duration.value, 0),
        polyline: route.overview_polyline.points,
        steps: route.legs[0].steps
      };
    } catch (error) {
      logger.error('Error calculating optimized route:', error);
      throw error;
    }
  }

  /**
   * Get ETA for delivery
   * @param {string} assignmentId - Assignment ID
   * @returns {Promise<Object>} ETA data
   */
  async getDeliveryETA(assignmentId) {
    try {
      const assignment = await this.assignmentModel.findById(assignmentId);
      if (!assignment) {
        throw new Error('Assignment not found');
      }

      const currentLocation = await this.trackingModel.getLatestByAssignmentId(assignmentId);
      if (!currentLocation) {
        throw new Error('No location data available');
      }

      // Calculate distance to delivery
      const distanceToDelivery = this.calculateDistance(
        currentLocation.latitude,
        currentLocation.longitude,
        assignment.delivery_latitude,
        assignment.delivery_longitude
      );

      // Estimate time based on current speed and traffic
      const currentSpeed = currentLocation.speed || 25; // Default 25 km/h
      const trafficFactor = 1.2; // 20% traffic delay
      const estimatedMinutes = (distanceToDelivery / currentSpeed) * 60 * trafficFactor;

      return {
        assignment_id: assignmentId,
        current_location: {
          latitude: currentLocation.latitude,
          longitude: currentLocation.longitude,
          speed: currentLocation.speed,
          heading: currentLocation.heading
        },
        destination: {
          latitude: assignment.delivery_latitude,
          longitude: assignment.delivery_longitude
        },
        distance_to_delivery_km: distanceToDelivery,
        estimated_time_minutes: Math.ceil(estimatedMinutes),
        estimated_arrival_time: new Date(Date.now() + estimatedMinutes * 60 * 1000),
        traffic_level: currentLocation.traffic_level || 'moderate'
      };
    } catch (error) {
      logger.error('Error calculating delivery ETA:', error);
      throw error;
    }
  }

  /**
   * Start location cleanup task
   */
  startLocationCleanup() {
    // Clean up old tracking records every hour
    setInterval(async () => {
      try {
        const deletedCount = await this.trackingModel.cleanupOldRecords(7); // Keep 7 days
        if (deletedCount > 0) {
          logger.info('Old tracking records cleaned up', { deleted_count: deletedCount });
        }
      } catch (error) {
        logger.error('Error during location cleanup:', error);
      }
    }, 60 * 60 * 1000); // Every hour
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
   * Get tracking statistics
   * @param {Object} filters - Filters
   * @returns {Promise<Object>} Statistics
   */
  async getTrackingStatistics(filters = {}) {
    try {
      const stats = await this.trackingModel.getStatistics(filters);

      return {
        success: true,
        message: 'Tracking statistics retrieved successfully',
        data: stats
      };
    } catch (error) {
      logger.error('Failed to get tracking statistics:', error);
      throw error;
    }
  }

  /**
   * Get connected clients count
   * @returns {Object} Client counts
   */
  getConnectedClientsCount() {
    const counts = {
      total: this.connectedClients.size,
      partners: 0,
      customers: 0,
      restaurants: 0
    };

    for (const client of this.connectedClients.values()) {
      counts[client.type]++;
    }

    return counts;
  }
}

module.exports = TrackingService;
