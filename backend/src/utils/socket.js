const logger = require('./logger');

/**
 * Emits a Socket.IO event to a specific user's room.
 * Safely handles cases where the io instance is not provided.
 *
 * @param {Object} io - The Socket.IO server instance
 * @param {string|number} userId - The ID of the user (used as room name)
 * @param {string} event - The name of the event to emit
 * @param {Object} data - The payload to send
 */
const emitToUser = (io, userId, event, data) => {
  if (!io) {
    logger.warn(`[Socket] io instance is missing or undefined. Cannot emit '${event}' to user ${userId}.`);
    return;
  }

  try {
    // We assume the user has joined a room matching their user ID string
    io.to(userId.toString()).emit(event, data);
    logger.info(`[Socket] Event '${event}' emitted to user ${userId}`);
  } catch (error) {
    logger.error(`[Socket] Error emitting event to user ${userId}: ${error.message}`);
  }
};

module.exports = {
  emitToUser
};
