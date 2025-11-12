#!/usr/bin/env node

/**
 * Sync Node Code Script
 *
 * This script synchronizes code from separate JS files in the nodes/ directory
 * back into the n8n workflow JSON files. It ensures tests pass before syncing.
 *
 * Usage:
 *   npm run sync                    # Sync all nodes to workflow
 *   npm run sync:check              # Check which nodes need syncing without modifying
 *   npm run sync:debug              # Sync with debug logging enabled
 *   node scripts/sync-nodes.js      # Direct execution
 *   node scripts/sync-nodes.js --with-logs  # Sync with debug logs
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Configuration
const NODES_DIR = path.join(__dirname, '../nodes');
const WORKFLOWS_DIR = path.join(__dirname, '../workflows');
const WORKFLOW_FILE = path.join(WORKFLOWS_DIR, 'receipt-processing.json');

// Mapping of node IDs to their file names
const NODE_MAPPINGS = [
  {
    id: 'parse-and-validate',
    file: 'parse-and-validate.js',
    name: 'Parse and Validate Data'
  },
  {
    id: 'merge-folder-id',
    file: 'merge-folder-id.js',
    name: 'Merge Folder ID'
  },
  {
    id: 'preserve-binary-after-check',
    file: 'preserve-binary-after-check.js',
    name: 'Preserve Binary After Check'
  },
  {
    id: 'prepare-spreadsheet-data',
    file: 'prepare-spreadsheet-data.js',
    name: 'Prepare Spreadsheet Data'
  },
  {
    id: 'merge-spreadsheet-id',
    file: 'merge-spreadsheet-id.js',
    name: 'Merge Spreadsheet ID'
  },
  {
    id: 'format-error',
    file: 'format-error.js',
    name: 'Format Error Message'
  }
];

// ANSI color codes for console output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

/**
 * Create a debug log statement with timestamp
 */
function createDebugLog(message, data = null) {
  const timestamp = 'new Date().toISOString()';
  if (data) {
    return `console.log('[DEBUG]', ${timestamp}, '${message}', ${data});`;
  }
  return `console.log('[DEBUG]', ${timestamp}, '${message}');`;
}

/**
 * Inject debug logs into code at strategic points
 */
function injectDebugLogs(code, nodeName) {
  const lines = code.split('\n');
  const injectedLines = [];

  // Add start log
  injectedLines.push(createDebugLog(`${nodeName}: Execution started`));
  injectedLines.push('');

  let inTryCatch = false;
  let tryBlockDepth = 0;
  let hasError = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmedLine = line.trim();

    // Track try-catch blocks
    if (trimmedLine.startsWith('try {')) {
      inTryCatch = true;
      tryBlockDepth++;
      injectedLines.push(line);
      injectedLines.push('  ' + createDebugLog(`${nodeName}: Entering try block`));
      continue;
    }

    if (trimmedLine.startsWith('} catch')) {
      injectedLines.push(line);
      // Extract error variable name
      const errorVarMatch = trimmedLine.match(/catch\s*\(\s*(\w+)\s*\)/);
      const errorVar = errorVarMatch ? errorVarMatch[1] : 'error';
      injectedLines.push('  ' + createDebugLog(`${nodeName}: Error caught`, `{error: ${errorVar}.message, stack: ${errorVar}.stack}`));
      hasError = true;
      continue;
    }

    // Add logs before throw statements
    if (trimmedLine.startsWith('throw new Error')) {
      const indent = line.match(/^\s*/)[0];
      const errorMatch = trimmedLine.match(/throw new Error\(['"`](.+?)['"`]\)/);
      if (errorMatch) {
        injectedLines.push(indent + createDebugLog(`${nodeName}: About to throw error`, `{message: '${errorMatch[1]}'}`));
      } else {
        injectedLines.push(indent + createDebugLog(`${nodeName}: About to throw error`));
      }
      injectedLines.push(line);
      continue;
    }

    // Add logs after variable assignments (key processing steps)
    if (trimmedLine.includes('const aiResponse =') || trimmedLine.includes('let aiResponse =')) {
      injectedLines.push(line);
      const indent = line.match(/^\s*/)[0];
      injectedLines.push(indent + createDebugLog(`${nodeName}: AI response extracted`, `{type: typeof aiResponse, length: aiResponse?.length, preview: aiResponse?.substring(0, 100)}`));
      continue;
    }

    if (trimmedLine.includes('const expenseData =') || trimmedLine.includes('let expenseData =')) {
      injectedLines.push(line);
      const indent = line.match(/^\s*/)[0];
      injectedLines.push(indent + createDebugLog(`${nodeName}: Expense data parsed`, 'expenseData'));
      continue;
    }

    if (trimmedLine.includes('const folderId =') || trimmedLine.includes('let folderId =')) {
      injectedLines.push(line);
      const indent = line.match(/^\s*/)[0];
      injectedLines.push(indent + createDebugLog(`${nodeName}: Folder ID determined`, '{folderId}'));
      continue;
    }

    if (trimmedLine.includes('const errorMessage =') || trimmedLine.includes('let errorMessage =')) {
      injectedLines.push(line);
      const indent = line.match(/^\s*/)[0];
      injectedLines.push(indent + createDebugLog(`${nodeName}: Error message formatted`, '{errorMessage}'));
      continue;
    }

    // Add log before return statements
    if (trimmedLine.startsWith('return [')) {
      const indent = line.match(/^\s*/)[0];
      injectedLines.push(indent + createDebugLog(`${nodeName}: Returning result`, `{itemCount: 1}`));
      injectedLines.push(line);
      continue;
    }

    // Regular line
    injectedLines.push(line);
  }

  return injectedLines.join('\n');
}

/**
 * Extract the actual code from a node JS file for n8n Code nodes.
 *
 * The node files are structured as:
 * 1. Header comment (removed)
 * 2. Helper functions (kept)
 * 3. Main execution function wrapper (unwrapped)
 * 4. Inline execution call (removed)
 * 5. Module.exports (removed)
 *
 * @param {string} filePath - Path to the node JS file
 * @param {boolean} withDebugLogs - Whether to inject debug logging
 * @returns {string} The extracted code ready for n8n
 */
function extractCodeFromFile(filePath, withDebugLogs = false) {
  const content = fs.readFileSync(filePath, 'utf8');

  // Step 1: Remove the header block comment (/** ... */)
  let code = content.replace(/^\/\*\*[\s\S]*?\*\/\s*/m, '');

  // Step 2: Extract helper functions and main execution code
  // Split by the "MAIN EXECUTION CODE" marker
  const parts = code.split(/\/\/ ={70,}\s*\/\/ MAIN EXECUTION CODE\s*\/\/ ={70,}/);

  let helperFunctions = '';
  let mainCode = '';

  if (parts.length === 2) {
    helperFunctions = parts[0].trim();
    mainCode = parts[1].trim();

    // Extract the body of executeParseAndValidate function
    const funcMatch = mainCode.match(/function\s+\w+\s*\([^)]*\)\s*\{([\s\S]*?)\n\}\s*(?:\/\/|$)/);
    if (funcMatch) {
      mainCode = funcMatch[1].trim();
    }
  } else {
    // Fallback: try to remove module.exports section
    code = code.replace(/\/\/ Export for testing[\s\S]*$/m, '');
    code = code.replace(/\/\/ Execute for n8n[\s\S]*$/m, '');
    code = code.replace(/return execute\w+\([^)]*\);\s*$/m, '');
    code = code.replace(/if \(typeof module[^}]+\}\s*$/m, '');
    return code.trim();
  }

  // Step 3: Combine helper functions and main code
  code = helperFunctions + '\n\n// ============================================================================\n// MAIN EXECUTION CODE\n// ============================================================================\n\n' + mainCode;

  code = code.trim();

  // Step 4: Inject debug logs if requested
  if (withDebugLogs) {
    const fileName = path.basename(filePath, '.js');
    const nodeName = fileName.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    code = injectDebugLogs(code, nodeName);
  }

  return code;
}

/**
 * Run tests and return whether they passed
 */
function runTests() {
  log('\n📋 Running tests...', 'cyan');

  try {
    execSync('npm test -- --passWithNoTests', {
      stdio: 'inherit',
      cwd: path.join(__dirname, '..')
    });
    log('✅ All tests passed!', 'green');
    return true;
  } catch (error) {
    log('❌ Tests failed! Cannot sync code to workflow.', 'red');
    log('Please fix the failing tests before syncing.', 'yellow');
    return false;
  }
}

/**
 * Check which nodes need syncing
 */
function checkNodesNeedSync(withDebugLogs = false) {
  const workflow = JSON.parse(fs.readFileSync(WORKFLOW_FILE, 'utf8'));
  const needsSync = [];

  for (const mapping of NODE_MAPPINGS) {
    const filePath = path.join(NODES_DIR, mapping.file);

    if (!fs.existsSync(filePath)) {
      log(`⚠️  File not found: ${mapping.file}`, 'yellow');
      continue;
    }

    const newCode = extractCodeFromFile(filePath, withDebugLogs);
    const node = workflow.nodes.find(n => n.id === mapping.id);

    if (!node) {
      log(`⚠️  Node not found in workflow: ${mapping.id}`, 'yellow');
      continue;
    }

    const currentCode = node.parameters.jsCode || '';

    if (currentCode.trim() !== newCode.trim()) {
      needsSync.push(mapping);
    }
  }

  return needsSync;
}

/**
 * Sync code from JS files to workflow
 */
function syncNodes(withDebugLogs = false) {
  const logMode = withDebugLogs ? ' (with debug logs)' : '';
  log(`\n🔄 Syncing nodes to workflow${logMode}...`, 'cyan');

  if (withDebugLogs) {
    log('⚠️  Debug logging is enabled - logs will be visible in n8n execution output', 'yellow');
  }

  // Load workflow
  const workflow = JSON.parse(fs.readFileSync(WORKFLOW_FILE, 'utf8'));
  let syncCount = 0;

  // Update each node
  for (const mapping of NODE_MAPPINGS) {
    const filePath = path.join(NODES_DIR, mapping.file);

    if (!fs.existsSync(filePath)) {
      log(`⚠️  Skipping ${mapping.name}: File not found`, 'yellow');
      continue;
    }

    const newCode = extractCodeFromFile(filePath, withDebugLogs);
    const node = workflow.nodes.find(n => n.id === mapping.id);

    if (!node) {
      log(`⚠️  Skipping ${mapping.name}: Node not found in workflow`, 'yellow');
      continue;
    }

    // Update the node's code
    node.parameters.jsCode = newCode;
    syncCount++;
    const debugIndicator = withDebugLogs ? ' 🐛' : '';
    log(`✅ Synced: ${mapping.name}${debugIndicator}`, 'green');
  }

  // Write back to file with pretty formatting
  fs.writeFileSync(WORKFLOW_FILE, JSON.stringify(workflow, null, 2));

  log(`\n✨ Successfully synced ${syncCount} nodes to workflow!`, 'green');
  log(`📁 Workflow file: ${WORKFLOW_FILE}`, 'blue');

  if (withDebugLogs) {
    log('\n📝 Debug logs will appear in n8n execution output with [DEBUG] prefix', 'cyan');
  }
}

/**
 * Main execution
 */
function main() {
  const args = process.argv.slice(2);
  const checkOnly = args.includes('--check-only');
  const withDebugLogs = args.includes('--with-logs') || args.includes('--debug');

  log('╔════════════════════════════════════════╗', 'cyan');
  log('║   n8n Node Code Sync Script           ║', 'cyan');
  log('╚════════════════════════════════════════╝', 'cyan');

  if (withDebugLogs) {
    log('🐛 Debug logging mode enabled', 'yellow');
  }

  if (checkOnly) {
    log('\n🔍 Checking which nodes need syncing...', 'cyan');
    const needsSync = checkNodesNeedSync(withDebugLogs);

    if (needsSync.length === 0) {
      log('\n✅ All nodes are up to date!', 'green');
      return;
    }

    log('\n📝 The following nodes need syncing:', 'yellow');
    needsSync.forEach(mapping => {
      log(`   - ${mapping.name} (${mapping.file})`, 'yellow');
    });
    const syncCmd = withDebugLogs ? 'npm run sync:debug' : 'npm run sync';
    log(`\nRun "${syncCmd}" to sync these nodes.`, 'blue');
    return;
  }

  // Run tests first
  if (!runTests()) {
    process.exit(1);
  }

  // Check what needs syncing
  const needsSync = checkNodesNeedSync(withDebugLogs);

  if (needsSync.length === 0) {
    log('\n✅ All nodes are already up to date!', 'green');
    return;
  }

  log(`\n📝 Found ${needsSync.length} node(s) to sync:`, 'blue');
  needsSync.forEach(mapping => {
    log(`   - ${mapping.name}`, 'blue');
  });

  // Sync the nodes
  syncNodes(withDebugLogs);

  log('\n💡 Next steps:', 'cyan');
  log('   1. Import the updated workflow into n8n', 'cyan');
  log('   2. Test the workflow with a receipt photo', 'cyan');
  log('   3. Verify all nodes work as expected', 'cyan');
  if (withDebugLogs) {
    log('   4. Check n8n execution logs for [DEBUG] messages', 'cyan');
  }
}

// Run the script
if (require.main === module) {
  try {
    main();
  } catch (error) {
    log(`\n❌ Error: ${error.message}`, 'red');
    if (error.stack) {
      log(error.stack, 'red');
    }
    process.exit(1);
  }
}

module.exports = {
  extractCodeFromFile,
  runTests,
  syncNodes,
  checkNodesNeedSync
};
