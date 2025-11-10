# Configuration Guide - Expense Tracker

This guide covers all configuration options and credential setup for the expense tracking workflows.

## Table of Contents

1. [Credential Management](#credential-management)
2. [Workflow Variables](#workflow-variables)
3. [Environment-Specific Settings](#environment-specific-settings)
4. [Advanced Configuration](#advanced-configuration)
5. [Security Best Practices](#security-best-practices)

---

## Credential Management

### Overview

The expense tracker requires five credential sets:

| Service | Type | Purpose | Cost |
|---------|------|---------|------|
| Telegram | API Token | Receive receipt photos | Free |
| OpenAI | API Key | Extract expense data | ~$0.01/receipt |
| Google Sheets | OAuth2 | Store expense data | Free |
| Google Drive | OAuth2 | Store receipt images | Free (15GB) |
| Gmail | OAuth2 | Send weekly summaries | Free |

### Telegram API Credential

**Credential Type**: `Telegram API`

**Required Fields**:
```
Access Token: 123456789:ABCdefGHIjklMNOpqrsTUVwxyz
```

**How to Obtain**:
1. Message [@BotFather](https://t.me/botfather) on Telegram
2. Send `/newbot`
3. Follow prompts to create bot
4. Copy token from BotFather's response

**Security Notes**:
- Never share bot token publicly
- Regenerate if compromised: Send `/revoke` to BotFather
- Consider IP whitelisting if self-hosting n8n

**Testing**:
```bash
# Test bot token
curl https://api.telegram.org/bot<YOUR_TOKEN>/getMe
```

Expected response:
```json
{
  "ok": true,
  "result": {
    "id": 123456789,
    "is_bot": true,
    "first_name": "Expense Tracker",
    "username": "your_bot_username"
  }
}
```

### OpenAI API Credential

**Credential Type**: `OpenAI API`

**Required Fields**:
```
API Key: sk-proj-...your-key...
```

**How to Obtain**:
1. Visit [platform.openai.com/api-keys](https://platform.openai.com/api-keys)
2. Click "Create new secret key"
3. Name: "Expense Tracker n8n"
4. Copy key immediately (cannot view again)

**Cost Management**:

Set usage limits in OpenAI dashboard:
- Recommended: $10-20/month for personal use
- Monitor: [platform.openai.com/usage](https://platform.openai.com/usage)

**Pricing** (as of 2024):
- GPT-4 Vision: ~$0.01-0.02 per image
- Monthly estimate for 100 receipts: $1-2

**Model Requirements**:
- Required: `gpt-4-vision-preview` or `gpt-4-turbo` with vision
- Not compatible: GPT-3.5 (no vision capability)

**Testing**:
```bash
curl https://api.openai.com/v1/models \
  -H "Authorization: Bearer YOUR_API_KEY"
```

### Google OAuth2 Credentials

All Google services (Sheets, Drive, Gmail) use the same OAuth2 client.

**Credential Type**: `Google OAuth2 API`

**Required Fields**:
```
Client ID: 123456789-abc...@apps.googleusercontent.com
Client Secret: GOCSPX-...
```

**Setup Process**:

1. **Create OAuth2 Client** (Google Cloud Console):
   - Navigate to: APIs & Services > Credentials
   - Create Credentials > OAuth client ID
   - Application type: Web application
   - Name: "n8n Expense Tracker"

2. **Configure Redirect URIs**:
   ```
   Production: https://your-domain.com/rest/oauth2-credential/callback
   Development: http://localhost:5678/rest/oauth2-credential/callback
   ```

3. **Required Scopes**:
   ```
   https://www.googleapis.com/auth/spreadsheets
   https://www.googleapis.com/auth/drive.file
   https://www.googleapis.com/auth/gmail.send
   ```

**OAuth Consent Screen**:
- App name: Expense Tracker
- User type: External (for personal use)
- Add your email as test user

**Credential Setup in n8n**:

For each Google service (repeat 3 times):

**Google Sheets OAuth2**:
1. Credentials > New > Google Sheets OAuth2 API
2. Name: "Google Sheets - Expenses"
3. Enter Client ID and Client Secret
4. Click "Connect my account"
5. Sign in with Google account
6. Grant all requested permissions
7. Verify "Connected" status shows green

**Google Drive OAuth2**:
1. Credentials > New > Google Drive OAuth2 API
2. Name: "Google Drive - Expenses"
3. Use same Client ID and Client Secret
4. Connect and authorize

**Gmail OAuth2**:
1. Credentials > New > Gmail OAuth2 API
2. Name: "Gmail - Expense Reports"
3. Use same Client ID and Client Secret
4. Connect and authorize

**Token Refresh**:
- OAuth2 tokens auto-refresh
- If "unauthorized" errors occur, reconnect credential

---

## Workflow Variables

### Receipt Processing Workflow

**Required Updates**:

1. **Google Sheets Document ID**:
   ```javascript
   // In all Google Sheets nodes
   documentId: "YOUR_SPREADSHEET_ID"

   // Replace with actual ID from URL:
   // https://docs.google.com/spreadsheets/d/1abc123def456/edit
   //                                       ^^^^^^^^^^^^^^^^
   documentId: "1abc123def456"
   ```

2. **Credential References**:
   ```javascript
   credentials: {
     telegramApi: "Telegram Expense Bot",
     openAiApi: "OpenAI GPT-4",
     googleSheetsOAuth2Api: "Google Sheets - Expenses",
     googleDriveOAuth2Api: "Google Drive - Expenses"
   }
   ```

**Optional Configurations**:

**Default Currency**:
```javascript
// In "Parse and Validate Data" node
expenseData.currency = expenseData.currency || 'CAD'; // Change to USD, EUR, etc.
```

**Expense Categories**:
```javascript
// In "Analyze Receipt with AI" prompt
category: The category of purchase. Choose from:
Groceries, Clothing, Eating Out, Transportation,
Entertainment, Healthcare, Utilities, Other
// Add custom categories as needed
```

**File Naming Pattern**:
```javascript
// In "Parse and Validate Data" node
const filename = `receipt_${expenseData.date}_${merchantSlug}_${timestamp}.jpg`;
// Customize format: receipt_YYYY-MM-DD_Merchant_timestamp.jpg
```

**Chat ID Restrictions** (Optional):
```javascript
// Add IF node after Telegram Trigger
// Only allow specific users
$json.message.from.id === 123456789
// Or allow multiple users
[123456789, 987654321].includes($json.message.from.id)
```

### Weekly Summary Workflow

**Required Updates**:

1. **Google Sheets Document ID**:
   ```javascript
   documentId: "YOUR_SPREADSHEET_ID"
   ```

2. **Email Recipient**:
   ```javascript
   // In "Send Weekly Summary Email" node
   sendTo: "your-email@example.com"

   // For multiple recipients
   sendTo: "email1@example.com,email2@example.com"
   ```

**Optional Configurations**:

**Schedule Configuration**:
```javascript
// In "Schedule Trigger" node
// Cron format: minute hour day month weekday

// Current: Monday 9 AM
"0 9 * * 1"

// Examples:
// Daily at 9 AM
"0 9 * * *"

// Monday and Friday at 9 AM
"0 9 * * 1,5"

// Last day of month at 10 AM
"0 10 L * *"

// First Monday of month
"0 9 * * 1#1"
```

**Timezone Settings**:
```javascript
// n8n uses server timezone by default
// To customize, modify date calculations in "Calculate Date Range" node
const now = new Date();
// Convert to specific timezone
const tzOffset = -5; // EST is UTC-5
now.setHours(now.getHours() + tzOffset);
```

**Email Styling**:
```javascript
// In "Format Email Content" node
// Customize colors
const primaryColor = '#667eea'; // Change to your brand color
const secondaryColor = '#764ba2';

// Modify gradient
background: linear-gradient(135deg, ${primaryColor} 0%, ${secondaryColor} 100%);
```

**Transaction Limit in Email**:
```javascript
// Show more/fewer transactions
let transactionRows = data.expenses.slice(0, 10).map(...);
//                                            ^^ Change to 5, 15, 20, etc.
```

---

## Environment-Specific Settings

### Production vs Development

**Development Setup**:
```javascript
// Use test credentials
Telegram: Test bot token
OpenAI: Lower usage limits
Google: Test spreadsheet
Email: Send to self only
```

**Production Setup**:
```javascript
// Use production credentials
Telegram: Production bot
OpenAI: Full quota
Google: Main spreadsheet
Email: Actual recipients
```

### n8n Cloud Configuration

**Webhook URL**:
```
https://your-instance.app.n8n.cloud/webhook/...
```

**OAuth Redirect**:
```
https://your-instance.app.n8n.cloud/rest/oauth2-credential/callback
```

**Environment Variables** (set in n8n Cloud dashboard):
```
SPREADSHEET_ID=1abc123def456
DEFAULT_CURRENCY=CAD
ADMIN_EMAIL=your-email@example.com
```

### Self-Hosted Configuration

**Docker Environment Variables**:
```bash
docker run -it --rm \
  --name n8n \
  -p 5678:5678 \
  -e N8N_BASIC_AUTH_ACTIVE=true \
  -e N8N_BASIC_AUTH_USER=admin \
  -e N8N_BASIC_AUTH_PASSWORD=your-password \
  -e WEBHOOK_URL=https://your-domain.com \
  -v ~/.n8n:/home/node/.n8n \
  n8nio/n8n
```

**Reverse Proxy (nginx)**:
```nginx
server {
    listen 80;
    server_name n8n.your-domain.com;

    location / {
        proxy_pass http://localhost:5678;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

---

## Advanced Configuration

### Error Logging to Google Sheets

Add error logging to track failures:

**Create "Error_Logs" Sheet**:
```
A1: Timestamp | B1: Error Type | C1: Error Message | D1: Node Name | E1: Chat ID
```

**Add Error Logging Node**:
```javascript
// After "Format Error Message" node
{
  "parameters": {
    "operation": "append",
    "documentId": "YOUR_SPREADSHEET_ID",
    "sheetName": "Error_Logs",
    "columns": {
      "Timestamp": "={{ $now }}",
      "Error Type": "={{ $json.error_type }}",
      "Error Message": "={{ $json.error_message }}",
      "Node Name": "={{ $json.node_name }}",
      "Chat ID": "={{ $json.chat_id }}"
    }
  }
}
```

### Multi-Currency Support

Track expenses in multiple currencies:

**Add Currency Conversion Node**:
```javascript
// After "Parse and Validate Data"
const exchangeRates = {
  'USD': 1,
  'CAD': 0.75,
  'EUR': 1.1,
  'GBP': 1.27
};

const baseCurrency = 'USD';
const rate = exchangeRates[$json.currency] || 1;
const amountInBase = parseFloat($json.total_cost) * rate;

return [{
  json: {
    ...$json,
    original_amount: $json.total_cost,
    original_currency: $json.currency,
    base_amount: amountInBase,
    base_currency: baseCurrency,
    exchange_rate: rate
  }
}];
```

### Budget Alerts

Send alerts when spending exceeds limits:

**Add Budget Check Node**:
```javascript
// After "Analyze Weekly Data" in summary workflow
const budgetLimits = {
  'Groceries': 500,
  'Eating Out': 300,
  'Entertainment': 200
};

const alerts = [];
data.by_category.forEach(cat => {
  if (budgetLimits[cat.category] && cat.amount > budgetLimits[cat.category]) {
    alerts.push({
      category: cat.category,
      spent: cat.amount,
      limit: budgetLimits[cat.category],
      over: cat.amount - budgetLimits[cat.category]
    });
  }
});

return [{
  json: {
    ...data,
    budget_alerts: alerts,
    has_alerts: alerts.length > 0
  }
}];
```

### Receipt Image Preprocessing

Improve AI accuracy with image enhancement:

**Add Image Processing Node** (requires additional setup):
```javascript
// After "Download Receipt" node
// Requires sharp npm package in n8n
const sharp = require('sharp');

const imageBuffer = Buffer.from($binary.data.data, 'base64');
const enhanced = await sharp(imageBuffer)
  .resize(2000, null, { fit: 'inside' })
  .normalize()
  .sharpen()
  .toBuffer();

return [{
  binary: {
    data: {
      data: enhanced.toString('base64'),
      mimeType: 'image/jpeg'
    }
  }
}];
```

---

## Security Best Practices

### Credential Protection

**Never Commit Credentials**:
```bash
# Add to .gitignore
*.env
credentials.json
config/secrets.js
```

**Rotate Keys Regularly**:
- Telegram: Every 6 months
- OpenAI: Every 3 months
- Google OAuth: Tokens auto-refresh

**Monitor Usage**:
- OpenAI: Check usage dashboard
- Google: Review API quotas
- Telegram: Check bot analytics

### Data Privacy

**Google Drive Permissions**:
- Set folder permissions to "Private"
- Never share receipt links publicly
- Use service account for production (advanced)

**Spreadsheet Access**:
- Limit sharing to necessary users
- Use "Viewer" access for reports
- Enable 2FA on Google account

**Telegram Security**:
- Enable bot privacy mode
- Restrict to specific chat IDs
- Delete receipts after processing (optional)

### n8n Security

**Basic Authentication**:
```bash
# For self-hosted
N8N_BASIC_AUTH_ACTIVE=true
N8N_BASIC_AUTH_USER=admin
N8N_BASIC_AUTH_PASSWORD=strong-password-here
```

**HTTPS Configuration**:
- Use SSL certificate (Let's Encrypt)
- Force HTTPS redirects
- Update OAuth redirect URIs to HTTPS

**Execution Data**:
- Enable execution retention limits
- Clear old execution logs regularly
- Disable saving binary data if not needed

---

## Troubleshooting Configuration Issues

### OAuth2 Connection Failed

**Symptoms**:
- "Unauthorized" errors
- "Invalid grant" messages

**Solutions**:
1. Verify redirect URI matches exactly
2. Check OAuth consent screen settings
3. Ensure user is added as test user
4. Reconnect credential in n8n

### Spreadsheet Not Found

**Symptoms**:
- "Spreadsheet not found" error
- "Permission denied" errors

**Solutions**:
1. Verify spreadsheet ID is correct
2. Check Google account has access
3. Ensure OAuth scopes include spreadsheets
4. Share spreadsheet with service account email

### Telegram Bot Not Responding

**Symptoms**:
- Messages not triggering workflow
- Bot appears offline

**Solutions**:
1. Verify bot token is correct
2. Check workflow is activated
3. Test bot with `/getMe` API call
4. Ensure n8n can receive webhooks

### OpenAI API Errors

**Symptoms**:
- "Rate limit exceeded"
- "Insufficient credits"
- "Invalid model"

**Solutions**:
1. Check API usage and billing
2. Verify model name is correct
3. Add payment method if needed
4. Reduce request frequency if rate limited

---

**Configuration Complete!** Your workflows are now properly configured and secure.
