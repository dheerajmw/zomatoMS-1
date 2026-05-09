const { getDB } = require('../database/connection');
const logger = require('../utils/logger');
const { v4: uuidv4 } = require('uuid');
const nodemailer = require('nodemailer');
const twilio = require('twilio');
const admin = require('firebase-admin');

class NotificationService {
  constructor() {
    this.db = getDB();
    this.emailTransporter = null;
    this.twilioClient = null;
    this.firebaseApp = null;
    
    this.initializeServices();
  }

  /**
   * Initialize notification services
   */
  initializeServices() {
    try {
      // Initialize email service
      if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
        this.emailTransporter = nodemailer.createTransport({
          host: process.env.SMTP_HOST,
          port: process.env.SMTP_PORT || 587,
          secure: false,
          auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS
          }
        });
      }

      // Initialize SMS service
      if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
        this.twilioClient = twilio(
          process.env.TWILIO_ACCOUNT_SID,
          process.env.TWILIO_AUTH_TOKEN
        );
      }

      // Initialize Firebase for push notifications
      if (process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_PRIVATE_KEY) {
        try {
          this.firebaseApp = admin.initializeApp({
            credential: admin.credential.cert({
              projectId: process.env.FIREBASE_PROJECT_ID,
              privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
              clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
              clientId: process.env.FIREBASE_CLIENT_ID
            })
          });
        } catch (error) {
          logger.warn('Firebase initialization failed:', error);
        }
      }

      logger.info('Notification services initialized');
    } catch (error) {
      logger.error('Error initializing notification services:', error);
    }
  }

  /**
   * Send notification
   * @param {Object} notificationData - Notification data
   * @returns {Promise<Object>} Notification result
   */
  async sendNotification(notificationData) {
    try {
      const notification = {
        notification_id: uuidv4(),
        recipient_id: notificationData.recipient_id,
        recipient_type: notificationData.recipient_type,
        recipient_email: notificationData.recipient_email,
        recipient_phone: notificationData.recipient_phone,
        device_token: notificationData.device_token,
        notification_type: notificationData.notification_type,
        notification_category: notificationData.notification_category,
        title: notificationData.title,
        message: notificationData.message,
        message_html: notificationData.message_html,
        message_data: notificationData.message_data || {},
        send_push: notificationData.send_push || false,
        send_email: notificationData.send_email || false,
        send_sms: notificationData.send_sms || false,
        send_webhook: notificationData.send_webhook || false,
        send_in_app: notificationData.send_in_app !== false,
        push_content: notificationData.push_content || {},
        email_content: notificationData.email_content || {},
        sms_content: notificationData.sms_content || {},
        webhook_content: notificationData.webhook_content || {},
        in_app_content: notificationData.in_app_content || {},
        priority: notificationData.priority || 'normal',
        is_urgent: notificationData.is_urgent || false,
        scheduled_at: notificationData.scheduled_at,
        expires_at: notificationData.expires_at,
        related_entity_id: notificationData.related_entity_id,
        related_entity_type: notificationData.related_entity_type,
        context_data: notificationData.context_data || {},
        correlation_id: notificationData.correlation_id,
        campaign_id: notificationData.campaign_id,
        personalization_data: notificationData.personalization_data || {},
        language: notificationData.language || 'en',
        timezone: notificationData.timezone || 'UTC',
        localization_data: notificationData.localization_data || {},
        respects_preferences: notificationData.respects_preferences !== false,
        preference_source: notificationData.preference_source || 'system',
        is_compliant: notificationData.is_compliant !== false,
        track_analytics: notificationData.track_analytics !== false,
        analytics_data: notificationData.analytics_data || {},
        notification_metadata: notificationData.notification_metadata || {},
        tags: notificationData.tags || [],
        department: notificationData.department,
        source: notificationData.source || 'system'
      };

      // Create notification record
      const [createdNotification] = await this.db('notifications').insert(notification).returning('*');

      // Process notification delivery
      const deliveryResults = await this.processNotificationDelivery(createdNotification);

      // Update notification with delivery results
      await this.updateNotificationDeliveryResults(createdNotification.notification_id, deliveryResults);

      logger.info('Notification sent successfully', {
        notification_id: createdNotification.notification_id,
        recipient_id: createdNotification.recipient_id,
        notification_type: createdNotification.notification_type
      });

      return {
        success: true,
        message: 'Notification sent successfully',
        data: {
          notification: createdNotification,
          delivery_results: deliveryResults
        }
      };
    } catch (error) {
      logger.error('Error sending notification:', error);
      throw error;
    }
  }

  /**
   * Process notification delivery
   * @param {Object} notification - Notification data
   * @returns {Promise<Object>} Delivery results
   */
  async processNotificationDelivery(notification) {
    const results = {
      push: { sent: false, error: null },
      email: { sent: false, error: null },
      sms: { sent: false, error: null },
      webhook: { sent: false, error: null },
      in_app: { sent: false, error: null }
    };

    try {
      // Send push notification
      if (notification.send_push && notification.device_token) {
        results.push = await this.sendPushNotification(notification);
      }

      // Send email notification
      if (notification.send_email && notification.recipient_email) {
        results.email = await this.sendEmailNotification(notification);
      }

      // Send SMS notification
      if (notification.send_sms && notification.recipient_phone) {
        results.sms = await this.sendSmsNotification(notification);
      }

      // Send webhook notification
      if (notification.send_webhook && notification.webhook_content?.url) {
        results.webhook = await this.sendWebhookNotification(notification);
      }

      // In-app notification is always considered "sent" (stored in database)
      if (notification.send_in_app) {
        results.in_app = { sent: true, error: null };
      }

      return results;
    } catch (error) {
      logger.error('Error processing notification delivery:', error);
      throw error;
    }
  }

  /**
   * Send push notification
   * @param {Object} notification - Notification data
   * @returns {Promise<Object>} Send result
   */
  async sendPushNotification(notification) {
    try {
      if (!this.firebaseApp) {
        return { sent: false, error: 'Firebase not initialized' };
      }

      const message = {
        token: notification.device_token,
        notification: {
          title: notification.title,
          body: notification.message,
          sound: 'default'
        },
        data: {
          notification_id: notification.notification_id,
          type: notification.notification_type,
          category: notification.notification_category,
          ...notification.push_content
        },
        android: {
          priority: notification.is_urgent ? 'high' : 'normal',
          ttl: notification.expires_at ? Math.floor((new Date(notification.expires_at) - new Date()) / 1000) : 3600
        },
        apns: {
          priority: notification.is_urgent ? 'high' : 'normal',
          ttl: notification.expires_at ? Math.floor((new Date(notification.expires_at) - new Date()) / 1000) : 3600
        }
      };

      const response = await this.firebaseApp.messaging().send(message);

      logger.debug('Push notification sent', {
        notification_id: notification.notification_id,
        response: response
      });

      return { sent: true, error: null, response };
    } catch (error) {
      logger.error('Error sending push notification:', error);
      return { sent: false, error: error.message };
    }
  }

  /**
   * Send email notification
   * @param {Object} notification - Notification data
   * @returns {Promise<Object>} Send result
   */
  async sendEmailNotification(notification) {
    try {
      if (!this.emailTransporter) {
        return { sent: false, error: 'Email service not initialized' };
      }

      const mailOptions = {
        from: process.env.SMTP_USER,
        to: notification.recipient_email,
        subject: notification.title,
        text: notification.message,
        html: notification.message_html || this.generateHtmlEmail(notification),
        ...notification.email_content
      };

      const response = await this.emailTransporter.sendMail(mailOptions);

      logger.debug('Email notification sent', {
        notification_id: notification.notification_id,
        response: response
      });

      return { sent: true, error: null, response };
    } catch (error) {
      logger.error('Error sending email notification:', error);
      return { sent: false, error: error.message };
    }
  }

  /**
   * Send SMS notification
   * @param {Object} notification - Notification data
   * @returns {Promise<Object>} Send result
   */
  async sendSmsNotification(notification) {
    try {
      if (!this.twilioClient) {
        return { sent: false, error: 'SMS service not initialized' };
      }

      const message = await this.twilioClient.messages.create({
        body: notification.message,
        from: process.env.TWILIO_PHONE_NUMBER,
        to: notification.recipient_phone,
        ...notification.sms_content
      });

      logger.debug('SMS notification sent', {
        notification_id: notification.notification_id,
        message_sid: message.sid
      });

      return { sent: true, error: null, response: message };
    } catch (error) {
      logger.error('Error sending SMS notification:', error);
      return { sent: false, error: error.message };
    }
  }

  /**
   * Send webhook notification
   * @param {Object} notification - Notification data
   * @returns {Promise<Object>} Send result
   */
  async sendWebhookNotification(notification) {
    try {
      const axios = require('axios');
      
      const webhookData = {
        notification_id: notification.notification_id,
        recipient_id: notification.recipient_id,
        recipient_type: notification.recipient_type,
        title: notification.title,
        message: notification.message,
        notification_type: notification.notification_type,
        notification_category: notification.notification_category,
        timestamp: new Date().toISOString(),
        ...notification.webhook_content
      };

      const response = await axios.post(
        notification.webhook_content.url,
        webhookData,
        {
          headers: {
            'Content-Type': 'application/json',
            'User-Agent': 'ZomatoMS-Notifications/1.0',
            ...notification.webhook_content.headers
          },
          timeout: 10000
        }
      );

      logger.debug('Webhook notification sent', {
        notification_id: notification.notification_id,
        status: response.status
      });

      return { sent: true, error: null, response };
    } catch (error) {
      logger.error('Error sending webhook notification:', error);
      return { sent: false, error: error.message };
    }
  }

  /**
   * Update notification delivery results
   * @param {string} notificationId - Notification ID
   * @param {Object} results - Delivery results
   * @returns {Promise<void>}
   */
  async updateNotificationDeliveryResults(notificationId, results) {
    try {
      const updateData = {
        delivery_results: results,
        push_results: results.push,
        email_results: results.email,
        sms_results: results.sms,
        webhook_results: results.webhook,
        updated_at: new Date()
      };

      // Determine overall status
      const hasSuccessfulDelivery = Object.values(results).some(result => result.sent);
      const hasFailedDelivery = Object.values(results).some(result => !result.sent && result.error);

      if (hasSuccessfulDelivery) {
        updateData.status = 'sent';
        updateData.sent_at = new Date();
      } else if (hasFailedDelivery) {
        updateData.status = 'failed';
        updateData.failed_at = new Date();
        updateData.failure_reason = 'All delivery channels failed';
      }

      await this.db('notifications')
        .where({ notification_id: notificationId })
        .update(updateData);
    } catch (error) {
      logger.error('Error updating notification delivery results:', error);
    }
  }

  /**
   * Get notifications for recipient
   * @param {Object} filters - Query filters
   * @returns {Promise<Object>} Notifications data
   */
  async getNotifications(filters = {}) {
    try {
      const {
        recipient_id,
        recipient_type,
        notification_type,
        notification_category,
        status,
        page = 1,
        limit = 20,
        sort_by = 'created_at',
        sort_order = 'desc'
      } = filters;

      let query = this.db('notifications');

      // Apply filters
      if (recipient_id) {
        query = query.where('recipient_id', recipient_id);
      }

      if (recipient_type) {
        query = query.where('recipient_type', recipient_type);
      }

      if (notification_type) {
        query = query.where('notification_type', notification_type);
      }

      if (notification_category) {
        query = query.where('notification_category', notification_category);
      }

      if (status) {
        query = query.where('status', status);
      }

      // Get total count
      const totalQuery = query.clone().clearSelect().clearOrder().count('* as total');
      const [{ total }] = await totalQuery;

      // Apply sorting and pagination
      const validSortFields = ['created_at', 'updated_at', 'sent_at', 'priority', 'notification_type'];
      const sortField = validSortFields.includes(sort_by) ? sortBy : 'created_at';
      const sortDirection = sort_order === 'asc' ? 'asc' : 'desc';

      const notifications = await query
        .select('*')
        .orderBy(sortField, sortDirection)
        .limit(limit)
        .offset((page - 1) * limit);

      return {
        notifications,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: parseInt(total),
          totalPages: Math.ceil(total / limit)
        }
      };
    } catch (error) {
      logger.error('Error getting notifications:', error);
      throw error;
    }
  }

  /**
   * Mark notification as read
   * @param {string} notificationId - Notification ID
   * @returns {Promise<Object>} Updated notification
   */
  async markAsRead(notificationId) {
    try {
      const [notification] = await this.db('notifications')
        .where({ notification_id: notificationId })
        .update({
          read_at: new Date(),
          updated_at: new Date()
        })
        .returning('*');

      if (!notification) {
        throw new Error('Notification not found');
      }

      logger.info('Notification marked as read', {
        notification_id: notificationId
      });

      return {
        success: true,
        message: 'Notification marked as read',
        data: notification
      };
    } catch (error) {
      logger.error('Error marking notification as read:', error);
      throw error;
    }
  }

  /**
   * Mark notification as clicked
   * @param {string} notificationId - Notification ID
   * @param {Object} clickData - Click data
   * @returns {Promise<Object>} Updated notification
   */
  async markAsClicked(notificationId, clickData = {}) {
    try {
      const [notification] = await this.db('notifications')
        .where({ notification_id: notificationId })
        .update({
          is_clicked: true,
          clicked_at: new Date(),
          click_action: clickData.action,
          click_data: clickData.data || {},
          updated_at: new Date()
        })
        .returning('*');

      if (!notification) {
        throw new Error('Notification not found');
      }

      logger.info('Notification marked as clicked', {
        notification_id: notificationId,
        action: clickData.action
      });

      return {
        success: true,
        message: 'Notification marked as clicked',
        data: notification
      };
    } catch (error) {
      logger.error('Error marking notification as clicked:', error);
      throw error;
    }
  }

  /**
   * Get notification statistics
   * @param {Object} filters - Filters
   * @returns {Promise<Object>} Statistics
   */
  async getNotificationStatistics(filters = {}) {
    try {
      const {
        recipient_type,
        notification_type,
        notification_category,
        date_from,
        date_to
      } = filters;

      let query = this.db('notifications');

      // Apply filters
      if (recipient_type) {
        query = query.where('recipient_type', recipient_type);
      }

      if (notification_type) {
        query = query.where('notification_type', notification_type);
      }

      if (notification_category) {
        query = query.where('notification_category', notification_category);
      }

      if (date_from) {
        query = query.where('created_at', '>=', date_from);
      }

      if (date_to) {
        query = query.where('created_at', '<=', date_to);
      }

      const stats = await query
        .select(
          this.db.raw('COUNT(*) as total_notifications'),
          this.db.raw('SUM(CASE WHEN status = \'sent\' THEN 1 ELSE 0 END) as sent_notifications'),
          this.db.raw('SUM(CASE WHEN status = \'failed\' THEN 1 ELSE 0 END) as failed_notifications'),
          this.db.raw('SUM(CASE WHEN read_at IS NOT NULL THEN 1 ELSE 0 END) as read_notifications'),
          this.db.raw('SUM(CASE WHEN is_clicked = true THEN 1 ELSE 0 END) as clicked_notifications'),
          this.db.raw('SUM(CASE WHEN send_push = true THEN 1 ELSE 0 END) as push_notifications'),
          this.db.raw('SUM(CASE WHEN send_email = true THEN 1 ELSE 0 END) as email_notifications'),
          this.db.raw('SUM(CASE WHEN send_sms = true THEN 1 ELSE 0 END) as sms_notifications')
        )
        .first();

      // Calculate rates
      const total = parseInt(stats.total_notifications) || 0;
      const sent = parseInt(stats.sent_notifications) || 0;
      const read = parseInt(stats.read_notifications) || 0;
      const clicked = parseInt(stats.clicked_notifications) || 0;

      const rates = {
        delivery_rate: total > 0 ? ((sent / total) * 100).toFixed(2) : 0,
        read_rate: sent > 0 ? ((read / sent) * 100).toFixed(2) : 0,
        click_rate: read > 0 ? ((clicked / read) * 100).toFixed(2) : 0
      };

      return {
        ...stats,
        total_notifications: total,
        sent_notifications: sent,
        failed_notifications: parseInt(stats.failed_notifications) || 0,
        read_notifications: read,
        clicked_notifications: clicked,
        push_notifications: parseInt(stats.push_notifications) || 0,
        email_notifications: parseInt(stats.email_notifications) || 0,
        sms_notifications: parseInt(stats.sms_notifications) || 0,
        ...rates
      };
    } catch (error) {
      logger.error('Error getting notification statistics:', error);
      throw error;
    }
  }

  /**
   * Generate HTML email
   * @param {Object} notification - Notification data
   * @returns {string} HTML email content
   */
  generateHtmlEmail(notification) {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${notification.title}</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #f8f9fa; padding: 20px; border-radius: 5px 5px 0 0; }
          .content { background: #ffffff; padding: 20px; border: 1px solid #e9ecef; }
          .footer { background: #f8f9fa; padding: 20px; border-radius: 0 0 5px 5px; text-align: center; font-size: 12px; color: #6c757d; }
          .title { color: #007bff; margin-bottom: 10px; }
          .message { margin-bottom: 20px; }
          .button { display: inline-block; padding: 10px 20px; background: #007bff; color: white; text-decoration: none; border-radius: 5px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h2 class="title">${notification.title}</h2>
          </div>
          <div class="content">
            <div class="message">${notification.message}</div>
            ${notification.push_content?.url ? `<a href="${notification.push_content.url}" class="button">View Details</a>` : ''}
          </div>
          <div class="footer">
            <p>This notification was sent by Zomato MS</p>
            <p>If you no longer wish to receive these emails, please update your notification preferences.</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  /**
   * Clean up old notifications
   * @param {number} retentionDays - Retention period in days
   * @returns {Promise<number>} Number of deleted records
   */
  async cleanupOldNotifications(retentionDays = 90) {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - retentionDays);

      const result = await this.db('notifications')
        .where('created_at', '<', cutoffDate)
        .del();

      logger.info('Old notifications cleaned up', {
        retention_days: retentionDays,
        cutoff_date: cutoffDate,
        deleted_count: result
      });

      return result;
    } catch (error) {
      logger.error('Error cleaning up old notifications:', error);
      throw error;
    }
  }
}

module.exports = NotificationService;
