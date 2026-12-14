const logger = require('./logger');

/**
 * Stub implementation for sending emails.
 * Logs the email details to the console instead of sending an actual email.
 * This prevents crashes if an email service is not configured.
 *
 * @param {Object} options
 * @param {string} options.to - Recipient email address
 * @param {string} options.subject - Email subject
 * @param {string} options.html - HTML content of the email
 * @returns {Promise<boolean>}
 */
const sendEmail = async ({ to, subject, html }) => {
  logger.info(`[Email Stub] Sending email...`);
  logger.info(`[Email Stub] To: ${to}`);
  logger.info(`[Email Stub] Subject: ${subject}`);
  // Uncomment the next line to log the HTML body as well
  // logger.info(`[Email Stub] HTML: ${html}`);
  
  return Promise.resolve(true);
};

module.exports = {
  sendEmail
};
