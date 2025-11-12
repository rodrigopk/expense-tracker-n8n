/**
 * Unit tests for Merge Spreadsheet ID node
 */

const mergeSpreadsheetId = require('../nodes/merge-spreadsheet-id');

describe('Merge Spreadsheet ID', () => {
  const createMockInput = (binaryData = {}) => ({
    first: () => ({
      json: {},
      binary: binaryData
    })
  });

  const createMockMergeData = () => ({
    total_cost: 100,
    currency: 'CAD',
    merchant_name: 'Test Store',
    sheet_name: 'January 2023',
    folder_name: 'Expenses_January_2023',
    filename: 'receipt_2023-01-01_Test_Store_123456.jpg',
    folder_id: 'folder-123',
    chat_id: 123456,
    processing_message_id: 789
  });

  describe('When spreadsheet already exists', () => {
    test('should use spreadsheet ID from check operation', () => {
      const mockInput = createMockInput({ data: 'mock-receipt-binary' });
      const mockNode = {
        'Merge Folder ID': {
          json: createMockMergeData(),
          binary: {
            data: 'mock-receipt-binary'
          }
        },
        'Check Spreadsheet Exists': {
          json: {
            files: [
              {
                id: 'existing-spreadsheet-id-123',
                name: 'Expenses - January 2023'
              }
            ]
          }
        }
      };

      const result = mergeSpreadsheetId(mockInput, mockNode);

      expect(result).toHaveLength(1);
      expect(result[0].json.spreadsheet_id).toBe('existing-spreadsheet-id-123');
      expect(result[0].json.spreadsheet_name).toBe('Expenses - January 2023');
      expect(result[0].json.merchant_name).toBe('Test Store');
      expect(result[0].binary.data).toBe('mock-receipt-binary');
    });

    test('should handle binary data from current item', () => {
      const mockInput = createMockInput({ data: 'current-item-binary' });
      const mockNode = {
        'Merge Folder ID': {
          json: createMockMergeData(),
          binary: {
            data: 'merge-folder-binary'
          }
        },
        'Check Spreadsheet Exists': {
          json: {
            files: [
              {
                id: 'spreadsheet-id',
                name: 'Expenses - January 2023'
              }
            ]
          }
        }
      };

      const result = mergeSpreadsheetId(mockInput, mockNode);

      // Should prefer current item binary data
      expect(result[0].binary.data).toBe('current-item-binary');
    });
  });

  describe('When spreadsheet needs to be created', () => {
    test('should use spreadsheet ID from create operation when no existing spreadsheet', () => {
      // This simulates the path: Prepare Spreadsheet Data -> Create Spreadsheet File -> Merge Spreadsheet ID
      // The current item has binary.receipt from Prepare Spreadsheet Data
      const mockInput = createMockInput({ receipt: 'receipt-from-prepare-node' });
      const mockNode = {
        'Merge Folder ID': {
          json: createMockMergeData(),
          binary: {
            data: 'original-receipt-binary'
          }
        },
        'Check Spreadsheet Exists': {
          json: {
            files: []
          }
        },
        'Create Spreadsheet File': {
          json: {
            id: 'new-spreadsheet-id-456',
            name: 'Expenses - January 2023'
          }
        }
      };

      const result = mergeSpreadsheetId(mockInput, mockNode);

      expect(result).toHaveLength(1);
      expect(result[0].json.spreadsheet_id).toBe('new-spreadsheet-id-456');
      expect(result[0].json.spreadsheet_name).toBe('Expenses - January 2023');
      expect(result[0].json.merchant_name).toBe('Test Store');
      // Should retrieve receipt from current item's binary.receipt
      expect(result[0].binary.data).toBe('receipt-from-prepare-node');
    });

    test('should retrieve binary from Prepare Spreadsheet Data node if not in current item', () => {
      const mockInput = createMockInput();
      const mockNode = {
        'Merge Folder ID': {
          json: createMockMergeData(),
          binary: {
            data: 'original-receipt-binary'
          }
        },
        'Check Spreadsheet Exists': {
          json: {
            files: []
          }
        },
        'Create Spreadsheet File': {
          json: {
            id: 'new-spreadsheet-id-789',
            name: 'Expenses - January 2023'
          }
        },
        'Prepare Spreadsheet Data': {
          binary: {
            receipt: 'receipt-from-prepare-node-fallback'
          }
        }
      };

      const result = mergeSpreadsheetId(mockInput, mockNode);

      expect(result[0].json.spreadsheet_id).toBe('new-spreadsheet-id-789');
      // Should fallback to Prepare Spreadsheet Data node's binary.receipt
      expect(result[0].binary.data).toBe('receipt-from-prepare-node-fallback');
    });

    test('should fallback to Merge Folder ID binary data if needed', () => {
      const mockInput = createMockInput();
      const mockNode = {
        'Merge Folder ID': {
          json: createMockMergeData(),
          binary: {
            data: 'fallback-receipt-binary'
          }
        },
        'Check Spreadsheet Exists': {
          json: {
            files: []
          }
        },
        'Create Spreadsheet File': {
          json: {
            id: 'new-spreadsheet-id-999',
            name: 'Expenses - January 2023'
          }
        }
      };

      const result = mergeSpreadsheetId(mockInput, mockNode);

      expect(result[0].json.spreadsheet_id).toBe('new-spreadsheet-id-999');
      // Should fallback to Merge Folder ID binary data
      expect(result[0].binary.data).toBe('fallback-receipt-binary');
    });
  });

  describe('Binary data priority', () => {
    test('should prioritize current item binary.receipt over binary.data', () => {
      const mockInput = createMockInput({
        receipt: 'receipt-priority',
        data: 'data-lower-priority'
      });
      const mockNode = {
        'Merge Folder ID': {
          json: createMockMergeData(),
          binary: {
            data: 'merge-folder-data'
          }
        },
        'Check Spreadsheet Exists': {
          json: {
            files: [{ id: 'spreadsheet-123', name: 'Test' }]
          }
        }
      };

      const result = mergeSpreadsheetId(mockInput, mockNode);

      expect(result[0].binary.data).toBe('receipt-priority');
    });

    test('should use current item binary.data if binary.receipt is not available', () => {
      const mockInput = createMockInput({
        data: 'current-data'
      });
      const mockNode = {
        'Merge Folder ID': {
          json: createMockMergeData(),
          binary: {
            data: 'merge-folder-data'
          }
        },
        'Check Spreadsheet Exists': {
          json: {
            files: [{ id: 'spreadsheet-123', name: 'Test' }]
          }
        }
      };

      const result = mergeSpreadsheetId(mockInput, mockNode);

      expect(result[0].binary.data).toBe('current-data');
    });
  });

  describe('Error handling', () => {
    test('should throw error if no binary data is available', () => {
      const mockInput = createMockInput();
      const mockNode = {
        'Merge Folder ID': {
          json: createMockMergeData(),
          binary: {}
        },
        'Check Spreadsheet Exists': {
          json: {
            files: [{ id: 'spreadsheet-123', name: 'Test' }]
          }
        }
      };

      expect(() => {
        mergeSpreadsheetId(mockInput, mockNode);
      }).toThrow('Receipt binary data is missing');
    });

    test('should throw error if binary data is null', () => {
      const mockInput = createMockInput({ data: null });
      const mockNode = {
        'Merge Folder ID': {
          json: createMockMergeData(),
          binary: {
            data: null
          }
        },
        'Check Spreadsheet Exists': {
          json: {
            files: [{ id: 'spreadsheet-123', name: 'Test' }]
          }
        }
      };

      expect(() => {
        mergeSpreadsheetId(mockInput, mockNode);
      }).toThrow('Receipt binary data is missing');
    });

    test('should throw error if binary data object has undefined data property', () => {
      // This tests the bug fix: binary data object exists but data property is undefined
      const mockInput = createMockInput({
        data: {
          data: undefined,
          mimeType: 'image/jpeg',
          fileName: 'receipt.jpg'
        }
      });
      const mockNode = {
        'Merge Folder ID': {
          json: createMockMergeData(),
          binary: {
            data: {
              data: undefined,
              mimeType: 'image/jpeg'
            }
          }
        },
        'Check Spreadsheet Exists': {
          json: {
            files: [{ id: 'spreadsheet-123', name: 'Test' }]
          }
        }
      };

      expect(() => {
        mergeSpreadsheetId(mockInput, mockNode);
      }).toThrow('Receipt binary data is missing');
    });

    test('should accept binary data object with valid data property', () => {
      const validBinaryData = {
        data: 'base64-encoded-image-data-here',
        mimeType: 'image/jpeg',
        fileName: 'receipt.jpg',
        fileExtension: 'jpg'
      };

      const mockInput = createMockInput({ data: validBinaryData });
      const mockNode = {
        'Merge Folder ID': {
          json: createMockMergeData(),
          binary: {
            data: {
              data: 'fallback-base64-data',
              mimeType: 'image/jpeg'
            }
          }
        },
        'Check Spreadsheet Exists': {
          json: {
            files: [{ id: 'spreadsheet-123', name: 'Test' }]
          }
        }
      };

      const result = mergeSpreadsheetId(mockInput, mockNode);

      expect(result[0].binary.data).toEqual(validBinaryData);
      expect(result[0].binary.data.data).toBe('base64-encoded-image-data-here');
    });
  });

  describe('Data preservation', () => {
    test('should preserve all fields from Merge Folder ID', () => {
      const mergeData = {
        ...createMockMergeData(),
        card_details: 'Visa ****1234',
        category: 'Groceries',
        payment_method: 'Credit Card',
        date: '2023-01-15'
      };

      const mockInput = createMockInput({ data: 'mock-binary' });
      const mockNode = {
        'Merge Folder ID': {
          json: mergeData,
          binary: {
            data: 'mock-binary'
          }
        },
        'Check Spreadsheet Exists': {
          json: {
            files: [{ id: 'spreadsheet-123', name: 'Expenses - January 2023' }]
          }
        }
      };

      const result = mergeSpreadsheetId(mockInput, mockNode);

      expect(result[0].json).toEqual({
        ...mergeData,
        spreadsheet_id: 'spreadsheet-123',
        spreadsheet_name: 'Expenses - January 2023'
      });
    });
  });
});
