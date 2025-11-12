/**
 * Unit tests for Format Error Message node
 * Tests the simplified error handler that always returns a generic message
 */

const formatError = require('../nodes/format-error');

// Mock console methods to prevent test output clutter
const mockConsoleLog = jest.spyOn(console, 'log').mockImplementation();
const mockConsoleError = jest.spyOn(console, 'error').mockImplementation();

describe('Format Error Message', () => {
  const GENERIC_ERROR_MESSAGE = '❌ Sorry, something went wrong while processing your receipt. Please try again.\n\nIf the problem persists, please contact support.';

  const createMockInput = (error) => ({
    first: () => ({
      json: { error },
      error
    })
  });

  const createMockNode = (chatId = 123456, processingMessageId = 789) => ({
    'Telegram Trigger': {
      json: {
        message: {
          chat: {
            id: chatId
          }
        }
      }
    },
    'Send Processing Message': {
      json: {
        message_id: processingMessageId
      }
    }
  });

  beforeEach(() => {
    mockConsoleLog.mockClear();
    mockConsoleError.mockClear();
  });

  afterAll(() => {
    mockConsoleLog.mockRestore();
    mockConsoleError.mockRestore();
  });

  describe('Generic error message', () => {
    test('should always return the same generic error message regardless of error type', () => {
      const errorTypes = [
        { message: 'File could not be found or download failed' },
        { message: 'Welcome to the OpenAI API' },
        { message: 'Invalid API key provided' },
        { message: 'Failed to parse JSON response' },
        { message: 'Google Drive API error occurred' },
        { message: 'Network timeout occurred' },
        { message: 'Some unexpected error happened' }
      ];

      errorTypes.forEach(error => {
        const mockInput = createMockInput(error);
        const mockNode = createMockNode();

        const result = formatError(mockInput, mockNode);

        expect(result).toHaveLength(1);
        expect(result[0].json.error_message).toBe(GENERIC_ERROR_MESSAGE);
        expect(result[0].json.chat_id).toBe(123456);
        expect(result[0].json.processing_message_id).toBe(789);
      });
    });

    test('should preserve detailed error information in error_details field', () => {
      const mockInput = createMockInput({
        message: 'Detailed error message with specific information'
      });
      const mockNode = createMockNode();

      const result = formatError(mockInput, mockNode);

      expect(result[0].json.error_details).toBe('Detailed error message with specific information');
      expect(result[0].json.error_message).toBe(GENERIC_ERROR_MESSAGE);
    });

    test('should log detailed error to console', () => {
      const mockInput = createMockInput({
        message: 'Test error'
      });
      const mockNode = createMockNode();

      formatError(mockInput, mockNode);

      expect(mockConsoleLog).toHaveBeenCalledWith(
        '[ERROR] Receipt processing failed:',
        expect.objectContaining({
          error: 'Test error',
          errorObject: expect.any(Object)
        })
      );
    });
  });

  describe('Chat ID handling', () => {
    test('should get chat ID from Telegram Trigger', () => {
      const mockInput = createMockInput({ message: 'Test error' });
      const mockNode = createMockNode(999888);

      const result = formatError(mockInput, mockNode);

      expect(result[0].json.chat_id).toBe(999888);
    });

    test('should fallback to item chat_id if Telegram Trigger unavailable', () => {
      const mockInput = {
        first: () => ({
          json: {
            error: { message: 'Test error' },
            chat_id: 111222
          },
          error: { message: 'Test error' }
        })
      };
      const mockNode = {
        'Telegram Trigger': {
          json: {}
        }
      };

      const result = formatError(mockInput, mockNode);

      expect(result[0].json.chat_id).toBe(111222);
    });

    test('should throw error if chat_id is not available', () => {
      const mockInput = createMockInput({ message: 'Test error' });
      const mockNode = {
        'Telegram Trigger': {
          json: {}
        }
      };

      expect(() => {
        formatError(mockInput, mockNode);
      }).toThrow('Cannot send error message to user - chat_id is missing');
    });

    test('should log to console when chat_id is missing', () => {
      const mockInput = createMockInput({ message: 'Test error' });
      const mockNode = {
        'Telegram Trigger': {
          json: {}
        }
      };

      try {
        formatError(mockInput, mockNode);
      } catch (e) {
        // Expected to throw
      }

      expect(mockConsoleError).toHaveBeenCalledWith(
        '[ERROR] Cannot send error message to user - chat_id is missing',
        expect.objectContaining({
          originalError: 'Test error'
        })
      );
    });
  });

  describe('Processing message ID handling', () => {
    test('should get processing message ID when available', () => {
      const mockInput = createMockInput({ message: 'Test error' });
      const mockNode = createMockNode(123, 456);

      const result = formatError(mockInput, mockNode);

      expect(result[0].json.processing_message_id).toBe(456);
    });

    test('should return null when processing message not sent yet', () => {
      const mockInput = createMockInput({ message: 'Test error' });
      const mockNode = {
        'Telegram Trigger': {
          json: {
            message: { chat: { id: 123 } }
          }
        }
      };

      const result = formatError(mockInput, mockNode);

      expect(result[0].json.processing_message_id).toBeNull();
    });
  });

  describe('Error details preservation', () => {
    test('should preserve full error details', () => {
      const mockInput = createMockInput({
        message: 'Detailed error message with stack trace',
        stack: 'Error stack...',
        code: 'ERR_CODE'
      });
      const mockNode = createMockNode();

      const result = formatError(mockInput, mockNode);

      expect(result[0].json.error_details).toContain('Detailed error message');
    });

    test('should handle error description property', () => {
      const mockInput = {
        first: () => ({
          json: {
            error: {
              description: 'Error description text'
            }
          },
          error: {
            description: 'Error description text'
          }
        })
      };
      const mockNode = createMockNode();

      const result = formatError(mockInput, mockNode);

      expect(result[0].json.error_details).toBe('Error description text');
    });

    test('should handle stringified error object', () => {
      const mockInput = {
        first: () => ({
          json: {
            error: { code: 500, status: 'failed' }
          },
          error: { code: 500, status: 'failed' }
        })
      };
      const mockNode = createMockNode();

      const result = formatError(mockInput, mockNode);

      expect(result[0].json.error_details).toContain('code');
      expect(result[0].json.error_details).toContain('500');
    });

    test('should handle n8n error format with errorMessage', () => {
      const mockInput = {
        first: () => ({
          json: {
            errorMessage: 'Primary error message',
            errorDescription: 'Additional details'
          }
        })
      };
      const mockNode = createMockNode();

      const result = formatError(mockInput, mockNode);

      expect(result[0].json.error_details).toBe('Primary error message: Additional details');
    });
  });
});
