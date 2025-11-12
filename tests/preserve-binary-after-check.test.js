/**
 * Unit tests for Preserve Binary After Check node
 */

const preserveBinary = require('../nodes/preserve-binary-after-check');

describe('Preserve Binary After Spreadsheet Check', () => {
  const createMockBinaryData = () => ({
    data: 'base64-encoded-receipt-image-data',
    mimeType: 'image/jpeg',
    fileName: 'receipt.jpg',
    fileExtension: 'jpg'
  });

  const createMockMergeData = () => ({
    total_cost: 100,
    currency: 'CAD',
    merchant_name: 'Test Store',
    category: 'Groceries',
    payment_method: 'Credit Card',
    card_details: 'Visa ****1234',
    date: '2023-01-15',
    sheet_name: 'January 2023',
    folder_name: 'Expenses_January_2023',
    filename: 'receipt_2023-01-15_Test_Store_123456.jpg',
    folder_id: 'folder-123',
    chat_id: 123456,
    processing_message_id: 789
  });

  describe('When spreadsheet exists', () => {
    test('should preserve binary data and merge with check results', () => {
      const mockInput = {
        first: () => ({
          json: {
            files: [
              {
                id: 'existing-spreadsheet-id',
                name: 'Expenses - January 2023'
              }
            ]
          }
        })
      };

      const mockNode = {
        'Merge Folder ID': {
          json: createMockMergeData(),
          binary: {
            data: createMockBinaryData()
          }
        }
      };

      const result = preserveBinary(mockInput, mockNode);

      expect(result).toHaveLength(1);
      expect(result[0].json.files).toHaveLength(1);
      expect(result[0].json.files[0].id).toBe('existing-spreadsheet-id');
      expect(result[0].json.files_count).toBe(1);
      expect(result[0].json.merchant_name).toBe('Test Store');
      expect(result[0].json.folder_id).toBe('folder-123');
      expect(result[0].binary.data).toEqual(createMockBinaryData());
      expect(result[0].binary.data.data).toBe('base64-encoded-receipt-image-data');
    });
  });

  describe('When spreadsheet does not exist', () => {
    test('should preserve binary data with empty files array', () => {
      const mockInput = {
        first: () => ({
          json: {
            files: []
          }
        })
      };

      const mockNode = {
        'Merge Folder ID': {
          json: createMockMergeData(),
          binary: {
            data: createMockBinaryData()
          }
        }
      };

      const result = preserveBinary(mockInput, mockNode);

      expect(result).toHaveLength(1);
      expect(result[0].json.files).toHaveLength(0);
      expect(result[0].json.files_count).toBe(0);
      expect(result[0].json.merchant_name).toBe('Test Store');
      expect(result[0].binary.data).toEqual(createMockBinaryData());
    });
  });

  describe('Binary data validation', () => {
    test('should handle empty object from Check Spreadsheet Exists gracefully', () => {
      // When Google Drive search returns {} instead of { files: [] }
      // This is a valid case - it means no spreadsheet was found
      const mockInput = {
        first: () => ({
          json: {}
        })
      };

      const mockNode = {
        'Merge Folder ID': {
          json: createMockMergeData(),
          binary: {
            data: createMockBinaryData()
          }
        }
      };

      const result = preserveBinary(mockInput, mockNode);

      // Should treat {} the same as { files: [] }
      expect(result).toHaveLength(1);
      expect(result[0].json.files).toHaveLength(0);
      expect(result[0].json.files_count).toBe(0);
      expect(result[0].json.merchant_name).toBe('Test Store');
      expect(result[0].json.folder_id).toBe('folder-123');
      expect(result[0].binary.data).toEqual(createMockBinaryData());
    });

    test('should throw error if Merge Folder ID node did not execute', () => {
      const mockInput = {
        first: () => ({
          json: {
            files: []
          }
        })
      };

      const mockNode = {}; // No Merge Folder ID node

      expect(() => {
        preserveBinary(mockInput, mockNode);
      }).toThrow('"Merge Folder ID" node did not execute');
    });

    test('should throw error if Merge Folder ID is missing required data', () => {
      const mockInput = {
        first: () => ({
          json: {
            files: []
          }
        })
      };

      const mockNode = {
        'Merge Folder ID': {
          json: {}, // Missing folder_id and other data
          binary: {
            data: createMockBinaryData()
          }
        }
      };

      expect(() => {
        preserveBinary(mockInput, mockNode);
      }).toThrow('missing required data (folder_id)');
    });

    test('should throw error if binary data is missing', () => {
      const mockInput = {
        first: () => ({
          json: {
            files: []
          }
        })
      };

      const mockNode = {
        'Merge Folder ID': {
          json: createMockMergeData(),
          binary: {}
        }
      };

      expect(() => {
        preserveBinary(mockInput, mockNode);
      }).toThrow('Receipt binary data is missing');
    });

    test('should throw error if binary data.data is missing', () => {
      const mockInput = {
        first: () => ({
          json: {
            files: []
          }
        })
      };

      const mockNode = {
        'Merge Folder ID': {
          json: createMockMergeData(),
          binary: {
            data: {
              mimeType: 'image/jpeg',
              fileName: 'receipt.jpg'
              // data property is missing!
            }
          }
        }
      };

      expect(() => {
        preserveBinary(mockInput, mockNode);
      }).toThrow('data" property is missing or undefined');
    });

    test('should accept valid binary data object', () => {
      const validBinary = createMockBinaryData();
      const mockInput = {
        first: () => ({
          json: {
            files: []
          }
        })
      };

      const mockNode = {
        'Merge Folder ID': {
          json: createMockMergeData(),
          binary: {
            data: validBinary
          }
        }
      };

      const result = preserveBinary(mockInput, mockNode);

      expect(result[0].binary.data).toEqual(validBinary);
      expect(result[0].binary.data.data).toBe('base64-encoded-receipt-image-data');
    });
  });

  describe('Data preservation', () => {
    test('should preserve all fields from Merge Folder ID', () => {
      const mergeData = createMockMergeData();
      const mockInput = {
        first: () => ({
          json: {
            files: [{ id: 'spreadsheet-123', name: 'Test' }]
          }
        })
      };

      const mockNode = {
        'Merge Folder ID': {
          json: mergeData,
          binary: {
            data: createMockBinaryData()
          }
        }
      };

      const result = preserveBinary(mockInput, mockNode);

      expect(result[0].json.total_cost).toBe(mergeData.total_cost);
      expect(result[0].json.merchant_name).toBe(mergeData.merchant_name);
      expect(result[0].json.category).toBe(mergeData.category);
      expect(result[0].json.payment_method).toBe(mergeData.payment_method);
      expect(result[0].json.card_details).toBe(mergeData.card_details);
      expect(result[0].json.date).toBe(mergeData.date);
      expect(result[0].json.sheet_name).toBe(mergeData.sheet_name);
      expect(result[0].json.folder_name).toBe(mergeData.folder_name);
      expect(result[0].json.filename).toBe(mergeData.filename);
      expect(result[0].json.folder_id).toBe(mergeData.folder_id);
      expect(result[0].json.chat_id).toBe(mergeData.chat_id);
      expect(result[0].json.processing_message_id).toBe(mergeData.processing_message_id);
    });
  });
});
