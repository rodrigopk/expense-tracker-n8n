/**
 * Unit tests for Parse and Validate Data node
 */

const parseAndValidate = require('../nodes/parse-and-validate');

describe('Parse and Validate Data', () => {
  // Mock $input and $node objects
  const createMockInput = (jsonData, binaryData = { data: 'mock-binary' }) => ({
    first: () => ({
      json: jsonData,
      binary: binaryData
    })
  });

  const createMockNode = (telegramChatId = 123456, processingMessageId = 789, downloadBinary = { data: 'mock-binary-from-download' }) => ({
    'Telegram Trigger': {
      json: {
        message: {
          chat: {
            id: telegramChatId
          }
        }
      }
    },
    'Send Processing Message': {
      json: {
        message_id: processingMessageId
      }
    },
    'Download Receipt': {
      binary: downloadBinary
    }
  });

  describe('Successful parsing', () => {
    test('should parse valid OpenAI response with nested array structure', () => {
      const mockInput = createMockInput([
        {
          id: 'msg_123',
          type: 'message',
          status: 'completed',
          content: [
            {
              type: 'output_text',
              text: '```json\n{\n  "total_cost": 45.28,\n  "currency": "CAD",\n  "category": "Groceries",\n  "payment_method": "Credit Card",\n  "card_last_4": "1137",\n  "card_flag": "Visa",\n  "merchant_name": "Loblaws",\n  "date": "2022-11-25"\n}\n```'
            }
          ],
          role: 'assistant'
        }
      ]);

      const mockNode = createMockNode();
      const result = parseAndValidate(mockInput, mockNode);

      expect(result).toHaveLength(1);
      expect(result[0].json.total_cost).toBe(45.28);
      expect(result[0].json.currency).toBe('CAD');
      expect(result[0].json.category).toBe('Groceries');
      expect(result[0].json.merchant_name).toBe('Loblaws');
      expect(result[0].json.card_details).toBe('Visa ****1137');
      expect(result[0].json.sheet_name).toBe('November 2022');
      expect(result[0].json.folder_name).toBe('Expenses_November_2022');
      expect(result[0].json.filename).toMatch(/^receipt_2022-11-25_Loblaws_\d+\.jpg$/);
    });

    test('should parse response without markdown code blocks', () => {
      const mockInput = createMockInput({
        content: [
          {
            text: '{"total_cost": 100.50, "currency": "USD", "category": "Eating Out", "payment_method": "Cash", "merchant_name": "Restaurant", "date": "2023-01-15"}'
          }
        ]
      });

      const mockNode = createMockNode();
      const result = parseAndValidate(mockInput, mockNode);

      expect(result).toHaveLength(1);
      expect(result[0].json.total_cost).toBe(100.50);
      expect(result[0].json.currency).toBe('USD');
      expect(result[0].json.category).toBe('Eating Out');
    });

    test('should apply default values for missing fields', () => {
      const mockInput = createMockInput({
        content: [
          {
            text: '{"total_cost": 50}'
          }
        ]
      });

      const mockNode = createMockNode();
      const result = parseAndValidate(mockInput, mockNode);

      expect(result[0].json.currency).toBe('CAD');
      expect(result[0].json.category).toBe('Other');
      expect(result[0].json.payment_method).toBe('Unknown');
      expect(result[0].json.merchant_name).toBe('Unknown Merchant');
      expect(result[0].json.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    test('should handle response with direct text property', () => {
      const mockInput = createMockInput({
        text: '```json\n{"total_cost": 25.99, "merchant_name": "Store"}\n```'
      });

      const mockNode = createMockNode();
      const result = parseAndValidate(mockInput, mockNode);

      expect(result).toHaveLength(1);
      expect(result[0].json.total_cost).toBe(25.99);
      expect(result[0].json.merchant_name).toBe('Store');
    });

    test('should retrieve binary data from Download Receipt node instead of current item', () => {
      // This test simulates the actual behavior where the AI node doesn't preserve binary data
      const mockInput = createMockInput(
        [
          {
            id: 'msg_123',
            type: 'message',
            status: 'completed',
            content: [
              {
                type: 'output_text',
                text: '{"total_cost": 46.75, "merchant_name": "Monkey Sushi Eglinton", "date": "2023-11-09"}'
              }
            ],
            role: 'assistant'
          }
        ],
        null  // No binary data in the current item (simulating Langchain node output)
      );

      const mockNode = createMockNode(123456, 789, { data: 'binary-from-download-node' });
      const result = parseAndValidate(mockInput, mockNode);

      expect(result).toHaveLength(1);
      expect(result[0].binary.data).toBe('binary-from-download-node');
      expect(result[0].json.total_cost).toBe(46.75);
      expect(result[0].json.merchant_name).toBe('Monkey Sushi Eglinton');
    });
  });

  describe('Error handling', () => {
    test('should throw error for missing text response', () => {
      const mockInput = createMockInput({ some_other_field: 'value' });
      const mockNode = createMockNode();

      expect(() => {
        parseAndValidate(mockInput, mockNode);
      }).toThrow('No valid text response from OpenAI');
    });

    test('should throw error for OpenAI welcome message', () => {
      const mockInput = createMockInput({
        text: 'Welcome to the OpenAI API'
      });
      const mockNode = createMockNode();

      expect(() => {
        parseAndValidate(mockInput, mockNode);
      }).toThrow('OpenAI API returned a welcome message');
    });

    test('should throw error for invalid JSON', () => {
      const mockInput = createMockInput({
        text: 'This is not valid JSON'
      });
      const mockNode = createMockNode();

      expect(() => {
        parseAndValidate(mockInput, mockNode);
      }).toThrow('Failed to parse AI response as JSON');
    });

    test('should throw error for missing total_cost', () => {
      const mockInput = createMockInput({
        text: '{"merchant_name": "Store", "date": "2023-01-01"}'
      });
      const mockNode = createMockNode();

      expect(() => {
        parseAndValidate(mockInput, mockNode);
      }).toThrow('Invalid or missing total_cost');
    });

    test('should throw error for invalid total_cost', () => {
      const mockInput = createMockInput({
        text: '{"total_cost": "not a number"}'
      });
      const mockNode = createMockNode();

      expect(() => {
        parseAndValidate(mockInput, mockNode);
      }).toThrow('Invalid or missing total_cost');
    });

    test('should throw error when binary data is missing from Download Receipt node', () => {
      const mockInput = createMockInput({
        content: [
          {
            text: '{"total_cost": 45.28, "merchant_name": "Test Store", "date": "2023-01-15"}'
          }
        ]
      });

      // Create mock node WITHOUT binary data in Download Receipt
      const mockNode = createMockNode(123456, 789, null);

      expect(() => {
        parseAndValidate(mockInput, mockNode);
      }).toThrow('Receipt image data is missing');
    });

    test('should throw error when Download Receipt node binary property is undefined', () => {
      const mockInput = createMockInput({
        content: [
          {
            text: '{"total_cost": 45.28, "merchant_name": "Test Store", "date": "2023-01-15"}'
          }
        ]
      });

      // Create mock node with Download Receipt but no binary property
      const mockNode = {
        'Telegram Trigger': {
          json: {
            message: {
              chat: {
                id: 123456
              }
            }
          }
        },
        'Send Processing Message': {
          json: {
            message_id: 789
          }
        },
        'Download Receipt': {
          // No binary property
        }
      };

      expect(() => {
        parseAndValidate(mockInput, mockNode);
      }).toThrow('Receipt image data is missing');
    });
  });

  describe('Card details formatting', () => {
    test('should format card details with both flag and last 4', () => {
      const mockInput = createMockInput({
        content: [
          {
            text: '{"total_cost": 100, "card_last_4": "4321", "card_flag": "Mastercard"}'
          }
        ]
      });

      const mockNode = createMockNode();
      const result = parseAndValidate(mockInput, mockNode);

      expect(result[0].json.card_details).toBe('Mastercard ****4321');
    });

    test('should format card details with only flag', () => {
      const mockInput = createMockInput({
        content: [
          {
            text: '{"total_cost": 100, "card_flag": "Amex"}'
          }
        ]
      });

      const mockNode = createMockNode();
      const result = parseAndValidate(mockInput, mockNode);

      expect(result[0].json.card_details).toBe('Amex');
    });

    test('should format card details with only last 4', () => {
      const mockInput = createMockInput({
        content: [
          {
            text: '{"total_cost": 100, "card_last_4": "5678"}'
          }
        ]
      });

      const mockNode = createMockNode();
      const result = parseAndValidate(mockInput, mockNode);

      expect(result[0].json.card_details).toBe('****5678');
    });

    test('should have empty card details when both missing', () => {
      const mockInput = createMockInput({
        content: [
          {
            text: '{"total_cost": 100}'
          }
        ]
      });

      const mockNode = createMockNode();
      const result = parseAndValidate(mockInput, mockNode);

      expect(result[0].json.card_details).toBe('');
    });
  });

  describe('Date and filename generation', () => {
    test('should generate correct month name and year', () => {
      const mockInput = createMockInput({
        content: [
          {
            text: '{"total_cost": 100, "date": "2023-03-15"}'
          }
        ]
      });

      const mockNode = createMockNode();
      const result = parseAndValidate(mockInput, mockNode);

      expect(result[0].json.sheet_name).toBe('March 2023');
      expect(result[0].json.folder_name).toBe('Expenses_March_2023');
    });

    test('should generate unique filename with timestamp', () => {
      const mockInput = createMockInput({
        content: [
          {
            text: '{"total_cost": 100, "merchant_name": "Test Store", "date": "2023-01-01"}'
          }
        ]
      });

      const mockNode = createMockNode();
      const result = parseAndValidate(mockInput, mockNode);

      expect(result[0].json.filename).toMatch(/^receipt_2023-01-01_Test_Store_\d+\.jpg$/);
    });

    test('should sanitize merchant name in filename', () => {
      const mockInput = createMockInput({
        content: [
          {
            text: '{"total_cost": 100, "merchant_name": "Store @ Main St!", "date": "2023-01-01"}'
          }
        ]
      });

      const mockNode = createMockNode();
      const result = parseAndValidate(mockInput, mockNode);

      expect(result[0].json.filename).toMatch(/^receipt_2023-01-01_Store___Main_St__\d+\.jpg$/);
    });
  });
});
