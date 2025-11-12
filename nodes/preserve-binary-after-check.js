/**
 * Preserve Binary After Spreadsheet Check Node
 * ID: preserve-binary-after-check
 *
 * This node solves a critical issue: Google Drive nodes don't preserve binary data
 * from previous nodes. After "Check Spreadsheet Exists", we need to manually
 * retrieve and merge the binary data from "Merge Folder ID" to ensure it's
 * available for the upload step.
 *
 * This node must be placed between:
 * - "Check Spreadsheet Exists" (input)
 * - "Spreadsheet Needs Creation?" (output)
 */

// ============================================================================
// MAIN EXECUTION CODE
// ============================================================================

function executePreserveBinary($input, $node) {
  // Get the spreadsheet check results from current input
  const checkResults = $input.first().json;

  // Verify Merge Folder ID node executed
  if (!$node['Merge Folder ID']) {
    throw new Error('"Merge Folder ID" node did not execute. Cannot retrieve binary data. This indicates the workflow failed before reaching the spreadsheet check.');
  }

  // Retrieve all the data from Merge Folder ID (which has everything including binary)
  const mergeFolderNode = $node['Merge Folder ID'];
  const mergeData = mergeFolderNode.json;
  const binaryData = mergeFolderNode.binary?.data;

  // Verify we have the expected data structure from Merge Folder ID
  if (!mergeData || !mergeData.folder_id) {
    throw new Error('"Merge Folder ID" node output is missing required data (folder_id). The workflow may have failed at the folder check/creation step. Check that "Parse and Validate Data" and "Check Drive Folder Exists" executed successfully.');
  }

  // Verify binary data exists
  if (!binaryData) {
    throw new Error('Receipt binary data is missing from "Merge Folder ID" node. Cannot proceed with upload. Check that "Parse and Validate Data" has binary.data from the downloaded receipt.');
  }

  // Verify binary data has the data property (n8n binary format)
  if (!binaryData.data) {
    throw new Error('Receipt binary data object exists but the "data" property is missing or undefined. Cannot proceed with upload. This indicates corrupted binary data.');
  }

  // Handle both {} and { files: [] } from Check Spreadsheet Exists
  // Both are valid responses - they just mean no spreadsheet was found
  // The downstream "Spreadsheet Needs Creation?" IF node will handle the logic
  const files = checkResults?.files || [];
  const files_count = files.length;

  // Return merged data: spreadsheet check results + all original data + binary
  return [{
    json: {
      ...mergeData,  // All the original data (merchant, category, etc.)
      files: files,  // Spreadsheet check results (empty array if none found)
      files_count: files_count
    },
    binary: {
      data: binaryData  // Preserve the receipt binary data
    }
  }];
}

// Export for testing
module.exports = executePreserveBinary;
