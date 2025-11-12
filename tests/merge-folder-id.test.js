/**
 * Unit tests for Merge Folder ID node
 */

const mergeFolderId = require('../nodes/merge-folder-id');

// Helper function to create realistic binary data structure
const createMockBinaryData = () => ({
  data: 'mock-base64-receipt-data',
  mimeType: 'image/jpeg',
  fileName: 'receipt.jpg'
});

describe('Merge Folder ID', () => {
  const createMockInput = () => ({
    first: () => ({
      json: {},
      binary: {}
    })
  });

  const createMockParseData = () => ({
    total_cost: 100,
    currency: 'CAD',
    merchant_name: 'Test Store',
    sheet_name: 'January 2023',
    folder_name: 'Expenses_January_2023',
    filename: 'receipt_2023-01-01_Test_Store_123456.jpg'
  });

  describe('When folder already exists', () => {
    test('should use folder ID from check operation', () => {
      const mockInput = createMockInput();
      const mockNode = {
        'Parse and Validate Data': {
          json: createMockParseData()
          // No binary data - it gets corrupted in real workflow
        },
        'Check Drive Folder Exists': {
          json: {
            files: [
              {
                id: 'existing-folder-id-123',
                name: 'Expenses_January_2023'
              }
            ]
          }
        },
        'Download Receipt': {
          binary: {
            data: createMockBinaryData()
          }
        }
      };

      const result = mergeFolderId(mockInput, mockNode);

      expect(result).toHaveLength(1);
      expect(result[0].json.folder_id).toBe('existing-folder-id-123');
      expect(result[0].json.merchant_name).toBe('Test Store');
      expect(result[0].binary.data).toEqual(createMockBinaryData());
    });

    test('should handle multiple folders and use first one', () => {
      const mockInput = createMockInput();
      const mockNode = {
        'Parse and Validate Data': {
          json: createMockParseData()
          // No binary data - it gets corrupted in real workflow
        },
        'Check Drive Folder Exists': {
          json: {
            files: [
              { id: 'first-folder-id', name: 'Folder 1' },
              { id: 'second-folder-id', name: 'Folder 2' }
            ]
          }
        },
        'Download Receipt': {
          binary: {
            data: createMockBinaryData()
          }
        }
      };

      const result = mergeFolderId(mockInput, mockNode);

      expect(result[0].json.folder_id).toBe('first-folder-id');
    });
  });

  describe('When folder needs to be created', () => {
    test('should use folder ID from create operation when no existing folder', () => {
      const mockInput = createMockInput();
      const mockNode = {
        'Parse and Validate Data': {
          json: createMockParseData()
          // No binary data - it gets corrupted in real workflow
        },
        'Check Drive Folder Exists': {
          json: {
            files: []
          }
        },
        'Create Drive Folder': {
          json: {
            id: 'new-folder-id-456',
            name: 'Expenses_January_2023'
          }
        },
        'Download Receipt': {
          binary: {
            data: createMockBinaryData()
          }
        }
      };

      const result = mergeFolderId(mockInput, mockNode);

      expect(result).toHaveLength(1);
      expect(result[0].json.folder_id).toBe('new-folder-id-456');
      expect(result[0].json.merchant_name).toBe('Test Store');
      expect(result[0].binary.data).toEqual(createMockBinaryData());
    });

    test('should use create operation when files array is null', () => {
      const mockInput = createMockInput();
      const mockNode = {
        'Parse and Validate Data': {
          json: createMockParseData()
          // No binary data - it gets corrupted in real workflow
        },
        'Check Drive Folder Exists': {
          json: {
            files: null
          }
        },
        'Create Drive Folder': {
          json: {
            id: 'new-folder-id-789',
            name: 'Expenses_January_2023'
          }
        },
        'Download Receipt': {
          binary: {
            data: createMockBinaryData()
          }
        }
      };

      const result = mergeFolderId(mockInput, mockNode);

      expect(result[0].json.folder_id).toBe('new-folder-id-789');
    });
  });

  describe('Data preservation', () => {
    test('should preserve all fields from Parse and Validate Data', () => {
      const mockInput = createMockInput();
      const parseData = {
        ...createMockParseData(),
        card_details: 'Visa ****1234',
        chat_id: 123456,
        processing_message_id: 789,
        category: 'Groceries',
        payment_method: 'Credit Card'
      };

      const mockNode = {
        'Parse and Validate Data': {
          json: parseData
          // No binary data - it gets corrupted in real workflow
        },
        'Check Drive Folder Exists': {
          json: {
            files: [{ id: 'folder-123' }]
          }
        },
        'Download Receipt': {
          binary: {
            data: createMockBinaryData()
          }
        }
      };

      const result = mergeFolderId(mockInput, mockNode);

      expect(result[0].json).toEqual({
        ...parseData,
        folder_id: 'folder-123'
      });
    });

    test('should preserve binary data', () => {
      const mockInput = createMockInput();
      const mockBinaryData = createMockBinaryData();

      const mockNode = {
        'Parse and Validate Data': {
          json: createMockParseData()
          // No binary data - it gets corrupted in real workflow
        },
        'Check Drive Folder Exists': {
          json: {
            files: [{ id: 'folder-123' }]
          }
        },
        'Download Receipt': {
          binary: {
            data: mockBinaryData
          }
        }
      };

      const result = mergeFolderId(mockInput, mockNode);

      expect(result[0].binary.data).toEqual(mockBinaryData);
      expect(result[0].binary.data.data).toBe('mock-base64-receipt-data');
    });
  });

  describe('Binary data validation', () => {
    test('should retrieve binary data from Download Receipt node', () => {
      const mockInput = createMockInput();
      const mockBinaryData = createMockBinaryData();

      const mockNode = {
        'Parse and Validate Data': {
          json: createMockParseData()
          // No binary data (simulating corrupted state)
        },
        'Check Drive Folder Exists': {
          json: {
            files: [{ id: 'folder-123' }]
          }
        },
        'Download Receipt': {
          binary: {
            data: mockBinaryData
          }
        }
      };

      const result = mergeFolderId(mockInput, mockNode);

      expect(result[0].binary.data).toEqual(mockBinaryData);
      expect(result[0].binary.data.data).toBe('mock-base64-receipt-data');
    });

    test('should throw error if Download Receipt node missing', () => {
      const mockInput = createMockInput();
      const mockNode = {
        'Parse and Validate Data': {
          json: createMockParseData()
        },
        'Check Drive Folder Exists': {
          json: { files: [{ id: 'folder-123' }] }
        }
        // Missing Download Receipt node
      };

      expect(() => {
        mergeFolderId(mockInput, mockNode);
      }).toThrow('"Download Receipt" node did not execute');
    });

    test('should throw error if binary data is missing from Download Receipt', () => {
      const mockInput = createMockInput();
      const mockNode = {
        'Parse and Validate Data': {
          json: createMockParseData()
        },
        'Check Drive Folder Exists': {
          json: { files: [{ id: 'folder-123' }] }
        },
        'Download Receipt': {
          binary: {}  // Missing data property
        }
      };

      expect(() => {
        mergeFolderId(mockInput, mockNode);
      }).toThrow('Receipt binary data is missing');
    });

    test('should throw error if binary data.data is invalid', () => {
      const mockInput = createMockInput();
      const mockNode = {
        'Parse and Validate Data': {
          json: createMockParseData()
        },
        'Check Drive Folder Exists': {
          json: { files: [{ id: 'folder-123' }] }
        },
        'Download Receipt': {
          binary: {
            data: {
              mimeType: 'image/jpeg',
              fileName: 'receipt.jpg'
              // Missing data property!
            }
          }
        }
      };

      expect(() => {
        mergeFolderId(mockInput, mockNode);
      }).toThrow('missing or empty base64 content');
    });
  });
});
