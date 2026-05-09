const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const User = require('../models/User');
const { setCache, getCache, deleteCache } = require('../cache/redis');
const logger = require('../utils/logger');

class AuthService {
  constructor() {
    this.userModel = new User();
    this.refreshTokenPrefix = 'refresh_token:';
    this.blacklistPrefix = 'blacklist:';
  }

  /**
   * Generate JWT access token
   * @param {Object} payload - Token payload
   * @returns {string}
   */
  generateAccessToken(payload) {
    return jwt.sign(payload, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRE || '24h',
      issuer: 'zomato-ms',
      audience: 'zomato-ms-users'
    });
  }

  /**
   * Generate JWT refresh token
   * @param {Object} payload - Token payload
   * @returns {string}
   */
  generateRefreshToken(payload) {
    return jwt.sign(payload, process.env.JWT_REFRESH_SECRET, {
      expiresIn: process.env.JWT_REFRESH_EXPIRE || '7d',
      issuer: 'zomato-ms',
      audience: 'zomato-ms-users'
    });
  }

  /**
   * Verify JWT access token
   * @param {string} token
   * @returns {Object}
   */
  verifyAccessToken(token) {
    try {
      return jwt.verify(token, process.env.JWT_SECRET, {
        issuer: 'zomato-ms',
        audience: 'zomato-ms-users'
      });
    } catch (error) {
      throw new Error('Invalid access token');
    }
  }

  /**
   * Verify JWT refresh token
   * @param {string} token
   * @returns {Object}
   */
  verifyRefreshToken(token) {
    try {
      return jwt.verify(token, process.env.JWT_REFRESH_SECRET, {
        issuer: 'zomato-ms',
        audience: 'zomato-ms-users'
      });
    } catch (error) {
      throw new Error('Invalid refresh token');
    }
  }

  /**
   * Register a new user
   * @param {Object} registrationData
   * @param {string} registrationData.email
   * @param {string} registrationData.password
   * @param {string} registrationData.first_name
   * @param {string} registrationData.last_name
   * @param {string} registrationData.phone
   * @param {string} registrationData.role
   * @returns {Promise<Object>}
   */
  async register(registrationData) {
    try {
      const { email, phone, password, first_name, last_name, role = 'customer' } = registrationData;

      // Validate input
      if (!email || !password || !first_name || !last_name) {
        throw new Error('Email, password, first name, and last name are required');
      }

      // Check if email already exists
      const emailExists = await this.userModel.emailExists(email);
      if (emailExists) {
        throw new Error('Email already registered');
      }

      // Check if phone already exists (if provided)
      if (phone) {
        const phoneExists = await this.userModel.phoneExists(phone);
        if (phoneExists) {
          throw new Error('Phone number already registered');
        }
      }

      // Create user
      const user = await this.userModel.create({
        email: email.toLowerCase(),
        phone,
        password,
        first_name,
        last_name,
        role
      });

      // Generate tokens
      const tokenPayload = {
        user_id: user.user_id,
        email: user.email,
        role: user.role
      };

      const access_token = this.generateAccessToken(tokenPayload);
      const refresh_token = this.generateRefreshToken(tokenPayload);

      // Store refresh token in cache
      await setCache(
        `${this.refreshTokenPrefix}${user.user_id}`,
        refresh_token,
        7 * 24 * 60 * 60 // 7 days in seconds
      );

      logger.info(`User registered successfully: ${email}`);
      
      return {
        user,
        access_token,
        refresh_token,
        token_type: 'Bearer',
        expires_in: 24 * 60 * 60 // 24 hours in seconds
      };
    } catch (error) {
      logger.error('Registration error:', error);
      throw error;
    }
  }

  /**
   * Authenticate user and return tokens
   * @param {string} email
   * @param {string} password
   * @returns {Promise<Object>}
   */
  async login(email, password) {
    try {
      if (!email || !password) {
        throw new Error('Email and password are required');
      }

      // Find user for authentication
      const user = await this.userModel.findByEmailForAuth(email.toLowerCase());
      if (!user) {
        throw new Error('Invalid credentials');
      }

      // Check if user is active
      if (!user.is_active) {
        throw new Error('Account is deactivated');
      }

      // Verify password
      const isPasswordValid = await bcrypt.compare(password, user.password_hash);
      if (!isPasswordValid) {
        throw new Error('Invalid credentials');
      }

      // Update last login
      await this.userModel.updateLastLogin(user.user_id);

      // Generate tokens
      const tokenPayload = {
        user_id: user.user_id,
        email: user.email,
        role: user.role
      };

      const access_token = this.generateAccessToken(tokenPayload);
      const refresh_token = this.generateRefreshToken(tokenPayload);

      // Store refresh token in cache
      await setCache(
        `${this.refreshTokenPrefix}${user.user_id}`,
        refresh_token,
        7 * 24 * 60 * 60 // 7 days in seconds
      );

      // Remove password hash from user object
      delete user.password_hash;

      logger.info(`User logged in successfully: ${email}`);
      
      return {
        user,
        access_token,
        refresh_token,
        token_type: 'Bearer',
        expires_in: 24 * 60 * 60 // 24 hours in seconds
      };
    } catch (error) {
      logger.error('Login error:', error);
      throw error;
    }
  }

  /**
   * Refresh access token using refresh token
   * @param {string} refresh_token
   * @returns {Promise<Object>}
   */
  async refreshToken(refresh_token) {
    try {
      if (!refresh_token) {
        throw new Error('Refresh token is required');
      }

      // Verify refresh token
      const decoded = this.verifyRefreshToken(refresh_token);
      
      // Check if refresh token exists in cache
      const storedToken = await getCache(`${this.refreshTokenPrefix}${decoded.user_id}`);
      if (!storedToken || storedToken !== refresh_token) {
        throw new Error('Invalid or expired refresh token');
      }

      // Get user
      const user = await this.userModel.findById(decoded.user_id);
      if (!user || !user.is_active) {
        throw new Error('User not found or inactive');
      }

      // Generate new tokens
      const tokenPayload = {
        user_id: user.user_id,
        email: user.email,
        role: user.role
      };

      const new_access_token = this.generateAccessToken(tokenPayload);
      const new_refresh_token = this.generateRefreshToken(tokenPayload);

      // Update refresh token in cache
      await setCache(
        `${this.refreshTokenPrefix}${user.user_id}`,
        new_refresh_token,
        7 * 24 * 60 * 60 // 7 days in seconds
      );

      logger.info(`Token refreshed successfully for user: ${user.email}`);
      
      return {
        access_token: new_access_token,
        refresh_token: new_refresh_token,
        token_type: 'Bearer',
        expires_in: 24 * 60 * 60 // 24 hours in seconds
      };
    } catch (error) {
      logger.error('Token refresh error:', error);
      throw error;
    }
  }

  /**
   * Logout user and invalidate tokens
   * @param {string} user_id
   * @param {string} access_token
   * @returns {Promise<boolean>}
   */
  async logout(user_id, access_token) {
    try {
      // Remove refresh token from cache
      await deleteCache(`${this.refreshTokenPrefix}${user_id}`);

      // Add access token to blacklist (optional, for additional security)
      const decoded = this.verifyAccessToken(access_token);
      const expiresAt = decoded.exp - Math.floor(Date.now() / 1000);
      
      if (expiresAt > 0) {
        await setCache(
          `${this.blacklistPrefix}${access_token}`,
          'blacklisted',
          expiresAt
        );
      }

      logger.info(`User logged out successfully: ${user_id}`);
      return true;
    } catch (error) {
      logger.error('Logout error:', error);
      throw error;
    }
  }

  /**
   * Check if access token is blacklisted
   * @param {string} token
   * @returns {Promise<boolean>}
   */
  async isTokenBlacklisted(token) {
    try {
      const blacklisted = await getCache(`${this.blacklistPrefix}${token}`);
      return !!blacklisted;
    } catch (error) {
      logger.error('Error checking blacklist:', error);
      return false;
    }
  }

  /**
   * Change user password
   * @param {string} user_id
   * @param {string} current_password
   * @param {string} new_password
   * @returns {Promise<boolean>}
   */
  async changePassword(user_id, current_password, new_password) {
    try {
      if (!current_password || !new_password) {
        throw new Error('Current password and new password are required');
      }

      // Get user with password
      const user = await this.userModel.findByEmailForAuth(
        (await this.userModel.findById(user_id)).email
      );

      if (!user) {
        throw new Error('User not found');
      }

      // Verify current password
      const isCurrentPasswordValid = await bcrypt.compare(current_password, user.password_hash);
      if (!isCurrentPasswordValid) {
        throw new Error('Current password is incorrect');
      }

      // Update password
      const updated = await this.userModel.updatePassword(user_id, new_password);

      if (updated) {
        // Invalidate all refresh tokens for this user
        await deleteCache(`${this.refreshTokenPrefix}${user_id}`);
        logger.info(`Password changed successfully for user: ${user_id}`);
      }

      return updated;
    } catch (error) {
      logger.error('Password change error:', error);
      throw error;
    }
  }

  /**
   * Validate token and get user info
   * @param {string} token
   * @returns {Promise<Object>}
   */
  async validateToken(token) {
    try {
      if (!token) {
        throw new Error('Token is required');
      }

      // Check if token is blacklisted
      const blacklisted = await this.isTokenBlacklisted(token);
      if (blacklisted) {
        throw new Error('Token is blacklisted');
      }

      // Verify token
      const decoded = this.verifyAccessToken(token);

      // Get user
      const user = await this.userModel.findById(decoded.user_id);
      if (!user || !user.is_active) {
        throw new Error('User not found or inactive');
      }

      return {
        user,
        decoded
      };
    } catch (error) {
      logger.error('Token validation error:', error);
      throw error;
    }
  }

  /**
   * Request password reset
   * @param {string} email
   * @returns {Promise<string>}
   */
  async requestPasswordReset(email) {
    try {
      if (!email) {
        throw new Error('Email is required');
      }

      const user = await this.userModel.findByEmail(email.toLowerCase());
      if (!user) {
        // Don't reveal if email exists or not
        throw new Error('If the email exists, a reset link has been sent');
      }

      // Generate reset token (in a real implementation, this would be sent via email)
      const resetToken = uuidv4();
      const resetTokenHash = await bcrypt.hash(resetToken, 12);
      
      // Store reset token in cache with 1 hour expiration
      await setCache(
        `reset_token:${user.user_id}`,
        resetTokenHash,
        60 * 60 // 1 hour in seconds
      );

      logger.info(`Password reset requested for: ${email}`);
      
      // In a real implementation, send email with reset token
      return resetToken; // For testing purposes
    } catch (error) {
      logger.error('Password reset request error:', error);
      throw error;
    }
  }

  /**
   * Reset password with token
   * @param {string} email
   * @param {string} reset_token
   * @param {string} new_password
   * @returns {Promise<boolean>}
   */
  async resetPassword(email, reset_token, new_password) {
    try {
      if (!email || !reset_token || !new_password) {
        throw new Error('Email, reset token, and new password are required');
      }

      const user = await this.userModel.findByEmail(email.toLowerCase());
      if (!user) {
        throw new Error('Invalid or expired reset token');
      }

      // Get stored reset token hash
      const storedTokenHash = await getCache(`reset_token:${user.user_id}`);
      if (!storedTokenHash) {
        throw new Error('Invalid or expired reset token');
      }

      // Verify reset token
      const isTokenValid = await bcrypt.compare(reset_token, storedTokenHash);
      if (!isTokenValid) {
        throw new Error('Invalid or expired reset token');
      }

      // Update password
      const updated = await this.userModel.updatePassword(user.user_id, new_password);

      if (updated) {
        // Remove reset token
        await deleteCache(`reset_token:${user.user_id}`);
        
        // Invalidate all refresh tokens for this user
        await deleteCache(`${this.refreshTokenPrefix}${user.user_id}`);
        
        logger.info(`Password reset successfully for: ${email}`);
      }

      return updated;
    } catch (error) {
      logger.error('Password reset error:', error);
      throw error;
    }
  }
}

module.exports = AuthService;
