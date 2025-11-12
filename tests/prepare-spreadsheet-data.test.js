/**
 * Unit tests for Prepare Spreadsheet Data node
 */

const prepareSpreadsheetData = require('../nodes/prepare-spreadsheet-data');

describe('Prepare Spreadsheet Data', () => {
  const createMockInput = () => ({
    first: () => ({
      json: {},
      binary: {}
    })
  });

  const createMockMergeData = () => ({
    total_cost: '25.99',
    currency: 'CAD',
    category: 'Groceries',
    payment_method: 'Credit Card',
    card_details: 'Visa ****1234',
    merchant_name: 'Test Store',
    date: '2025-01-15',
    sheet_name: 'January 2025',
    folder_name: 'Expenses_January_2025',
    filename: 'receipt_2025-01-15_Test_Store_1234567890.jpg',
    folder_id: 'folder123',
    chat_id: 123456789,
    processing_message_id: 999
  });

  const createMockBinaryData = () => ({
    data: Buffer.from('fake-image-data').toString('base64'),
    mimeType: 'image/jpeg',
    fileName: 'receipt.jpg',
    fileExtension: 'jpg'
  });

  describe('CSV generation', () => {
    test('should create CSV binary data with correct structure', () => {
      const mockInput = createMockInput();
      const mockNode = {
        'Merge Folder ID': {
          json: createMockMergeData(),
          binary: {
            data: createMockBinaryData()
          }
        }
      };

      const result = prepareSpreadsheetData(mockInput, mockNode);

      // Verify the result structure
      expect(result).toHaveLength(1);
      expect(result[0]).toHaveProperty('json');
      expect(result[0]).toHaveProperty('binary');
      expect(result[0].binary).toHaveProperty('data');
      expect(result[0].binary).toHaveProperty('receipt');
    });

    test('should create valid CSV data in binary.data', () => {
      const mockInput = createMockInput();
      const mockNode = {
        'Merge Folder ID': {
          json: createMockMergeData(),
          binary: {
            data: createMockBinaryData()
          }
        }
      };

      const result = prepareSpreadsheetData(mockInput, mockNode);
      const csvBinary = result[0].binary.data;

      // Verify binary data structure
      expect(csvBinary).toHaveProperty('data');
      expect(csvBinary).toHaveProperty('mimeType');
      expect(csvBinary).toHaveProperty('fileName');

      expect(csvBinary.mimeType).toBe('text/csv');
      expect(csvBinary.fileName).toBe('expenses.csv');

      // Decode and verify CSV content
      const csvContent = Buffer.from(csvBinary.data, 'base64').toString('utf-8');
      expect(csvContent).toContain('Date,Merchant,Category');
      expect(csvContent).toContain('Receipt Link,Running Total');
    });

    test('should create CSV with exact header format', () => {
      const mockInput = createMockInput();
      const mockNode = {
        'Merge Folder ID': {
          json: createMockMergeData(),
          binary: {
            data: createMockBinaryData()
          }
        }
      };

      const result = prepareSpreadsheetData(mockInput, mockNode);
      const csvBinary = result[0].binary.data;
      const csvContent = Buffer.from(csvBinary.data, 'base64').toString('utf-8');

      // Verify exact header format
      const expectedHeaders = 'Date,Merchant,Category,Payment Method,Card Details,Amount,Receipt Link,Running Total\n';
      expect(csvContent).toBe(expectedHeaders);
    });
  });

  describe('Data preservation', () => {
    test('should preserve all fields from Merge Folder ID', () => {
      const mockInput = createMockInput();
      const mergeData = createMockMergeData();
      const mockNode = {
        'Merge Folder ID': {
          json: mergeData,
          binary: {
            data: createMockBinaryData()
          }
        }
      };

      const result = prepareSpreadsheetData(mockInput, mockNode);
      const output = result[0].json;

      // Verify all original fields are preserved
      expect(output.total_cost).toBe('25.99');
      expect(output.currency).toBe('CAD');
      expect(output.category).toBe('Groceries');
      expect(output.merchant_name).toBe('Test Store');
      expect(output.folder_id).toBe('folder123');
      expect(output.sheet_name).toBe('January 2025');
      expect(output.chat_id).toBe(123456789);
      expect(output).toEqual(mergeData);
    });

    test('should preserve receipt image in binary.receipt', () => {
      const mockInput = createMockInput();
      const mockBinaryData = createMockBinaryData();
      const mockNode = {
        'Merge Folder ID': {
          json: createMockMergeData(),
          binary: {
            data: mockBinaryData
          }
        }
      };

      const result = prepareSpreadsheetData(mockInput, mockNode);
      const receiptBinary = result[0].binary.receipt;

      // Verify receipt binary is preserved
      expect(receiptBinary).toBeDefined();
      expect(receiptBinary.mimeType).toBe('image/jpeg');
      expect(receiptBinary.data).toBe(mockBinaryData.data);
    });
  });

  describe('Edge cases', () => {
    test('should handle minimal merge data', () => {
      const mockInput = createMockInput();
      const minimalData = {
        folder_id: 'folder123',
        sheet_name: 'January 2025'
      };
      const mockNode = {
        'Merge Folder ID': {
          json: minimalData,
          binary: {
            data: createMockBinaryData()
          }
        }
      };

      const result = prepareSpreadsheetData(mockInput, mockNode);

      expect(result).toHaveLength(1);
      expect(result[0].json.folder_id).toBe('folder123');
      expect(result[0].json.sheet_name).toBe('January 2025');
      expect(result[0].binary.data).toHaveProperty('data');
      expect(result[0].binary.receipt).toBeDefined();
    });
  });
});
