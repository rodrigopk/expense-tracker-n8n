/**
 * Format Error Message Node
 * ID: format-error
 *
 * Simplified error handler that always sends a generic error message to the user
 * while logging detailed error information to the console for debugging.
 */

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Extracts error details from various possible error formats
 * @param {Object} item - The error item from n8n
 * @returns {string} The extracted error message
 */
function extractErrorDetails(item) {
  let errorString = '';

  if (item.json.errorMessage) {
    // n8n error output format (most common)
    errorString = item.json.errorMessage;
    if (item.json.errorDescription) {
      errorString += ': ' + item.json.errorDescription;
    }
  } else if (item.json.error) {
    // Nested error object
    const error = item.json.error;
    errorString = error.message || error.description || JSON.stringify(error);
  } else if (item.error) {
    // Top-level error property
    errorString = item.error.message || item.error.description || JSON.stringify(item.error);
  } else if (typeof item.json === 'string') {
    // Error message is the entire json
    errorString = item.json;
  } else {
    // Fallback: stringify whatever we have
    errorString = JSON.stringify(item.json);
  }

  // Ensure we have a valid error string
  if (!errorString || errorString === '{}' || errorString === 'null') {
    errorString = 'Unknown error occurred';
  }

  return errorString;
}

/**
 * Attempts to retrieve chat_id from various sources in priority order
 * @param {Object} item - The error item
 * @param {Object} $node - The n8n node context
 * @returns {string|null} The chat_id or null if not found
 */
function getChatId(item, $node) {
  // Priority 1: Try Parse and Validate Data node (most reliable after parsing)
  try {
    if ($node['Parse and Validate Data'] && $node['Parse and Validate Data'].json) {
      const chatId = $node['Parse and Validate Data'].json.chat_id;
      if (chatId) return chatId;
    }
  } catch (e) {
    // Continue to next fallback
  }

  // Priority 2: Try Telegram Trigger (original source)
  try {
    const chatId = $node['Telegram Trigger'].json.message.chat.id;
    if (chatId) return chatId;
  } catch (e) {
    // Continue to next fallback
  }

  // Priority 3: Try current error item (might have chat_id if error happened late)
  if (item.json.chat_id) {
    return item.json.chat_id;
  }

  return null;
}

/**
 * Attempts to retrieve processing_message_id if it exists
 * @param {Object} $node - The n8n node context
 * @returns {string|null} The processing_message_id or null if not found
 */
function getProcessingMessageId($node) {
  try {
    if ($node['Send Processing Message'] && $node['Send Processing Message'].json) {
      return $node['Send Processing Message'].json.message_id;
    }
  } catch (e) {
    // Processing message wasn't sent yet, that's ok
  }
  return null;
}

// ============================================================================
// MAIN EXECUTION CODE
// ============================================================================

function executeFormatError($input, $node) {
  const item = $input.first();

  // Extract detailed error information
  const errorDetails = extractErrorDetails(item);

  // Log detailed error to console for debugging
  console.log('[ERROR] Receipt processing failed:', {
    timestamp: new Date().toISOString(),
    error: errorDetails,
    errorObject: item.json
  });

  // Get chat_id for sending error message
  const chatId = getChatId(item, $node);

  // Get processing message ID if it exists
  const processingMessageId = getProcessingMessageId($node);

  // Use a generic, user-friendly error message
  const errorMessage = '❌ Sorry, something went wrong while processing your receipt. Please try again.\n\nIf the problem persists, please contact support.';

  // If we can't find chat_id, log it and throw an error for admin visibility
  if (!chatId) {
    console.error('[ERROR] Cannot send error message to user - chat_id is missing', {
      timestamp: new Date().toISOString(),
      originalError: errorDetails
    });
    throw new Error(`Cannot send error message to user - chat_id is missing. Original error was: ${errorDetails}`);
  }

  return [{
    json: {
      chat_id: chatId,
      processing_message_id: processingMessageId,
      error_message: errorMessage,
      error_details: errorDetails  // Kept for internal logging if needed
    }
  }];
}

// Export for testing
module.exports = executeFormatError;
