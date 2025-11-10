# Expense Tracker with n8n

A fully automated expense tracking system built with n8n that processes receipt photos via Telegram, extracts expense data using AI, and maintains organized records in Google Drive and Google Sheets.

## Features

- **📸 Telegram Receipt Capture**: Send receipt photos directly through Telegram bot
- **🤖 AI-Powered Data Extraction**: Uses GPT-4 Vision to automatically extract:
  - Total cost and currency
  - Merchant name
  - Purchase date
  - Category (Groceries, Clothing, Eating Out, etc.)
  - Payment method and card details
- **☁️ Automated Cloud Storage**: Receipts automatically organized by month in Google Drive
- **📊 Smart Spreadsheet Tracking**: Auto-updating Google Sheets with:
  - Detailed transaction logs
  - Category-based summaries
  - Payment method breakdowns
  - Monthly totals and formulas
- **📧 Weekly Email Summaries**: Automated Monday morning reports with:
  - Total weekly spending
  - Category breakdowns with visualizations
  - Payment method analysis
  - Recent transaction listings
- **🛡️ Comprehensive Error Handling**: User-friendly error messages for all failure scenarios
- **🔄 Month-Based Organization**: Automatic creation of monthly folders and sheets

## Prerequisites

Before you begin, ensure you have:

1. **n8n Installation**: Self-hosted or cloud instance of n8n (v1.0+)
2. **Telegram Bot**: Bot token from [@BotFather](https://t.me/botfather)
3. **OpenAI API Key**: Access to GPT-4 Vision API
4. **Google Cloud Project** with the following APIs enabled:
   - Google Drive API
   - Google Sheets API
   - Gmail API
5. **OAuth2 Credentials** for Google services

## Quick Start

### 1. Clone the Repository

```bash
git clone https://github.com/yourusername/expense-tracker-n8n.git
cd expense-tracker-n8n
```

### 2. Import Workflows to n8n

1. Open your n8n instance
2. Go to **Workflows** > **Import from File**
3. Import `workflows/receipt-processing.json`
4. Import `workflows/weekly-summary.json`

### 3. Configure Credentials

In n8n, create credentials for:

- **Telegram Bot API**: Add your bot token
- **OpenAI API**: Add your API key
- **Google Sheets OAuth2**: Configure OAuth2 connection
- **Google Drive OAuth2**: Configure OAuth2 connection
- **Gmail OAuth2**: Configure OAuth2 connection

See [Configuration Guide](docs/configuration.md) for detailed setup instructions.

### 4. Update Workflow Settings

In both workflows, update:

- **Spreadsheet ID**: Replace `YOUR_SPREADSHEET_ID` with your Google Sheets ID
- **Email Recipients**: Update email address in weekly summary workflow
- **Telegram Chat Filters** (optional): Restrict to specific users/chats

### 5. Activate Workflows

1. Open each workflow in n8n
2. Click **Activate** toggle in the top right
3. Test by sending a receipt photo to your Telegram bot

## Architecture Overview

### Receipt Processing Workflow

```
Telegram Message → Photo Check → Processing Message → Download Receipt
→ AI Analysis → Data Validation → Drive Folder Check/Create
→ Upload Receipt → Sheet Check/Create → Append Data → Update Summary
→ Success Message
```

**Error Handling Flow:**
```
Any Error → Format Error → Delete Processing Message → Send User-Friendly Error
```

### Weekly Summary Workflow

```
Schedule Trigger (Monday 9 AM) → Calculate Date Range
→ Read Sheet(s) → Filter Last 7 Days → Calculate Summaries
→ Format HTML Email → Send via Gmail
```

## Workflow Details

### Receipt Processing

**Trigger**: Telegram message with photo
**Execution Time**: 10-20 seconds per receipt
**Key Steps**:
1. Validates photo attachment
2. Downloads highest resolution image
3. Sends to OpenAI Vision API for analysis
4. Validates and normalizes extracted data
5. Organizes by month (e.g., "Expenses_January_2025")
6. Creates Google Drive folders if needed
7. Uploads receipt with unique filename
8. Creates/updates Google Sheets with transaction
9. Updates summary formulas
10. Sends confirmation with details and receipt link

**Error Handling**:
- Receipt parsing errors: Suggests better photo quality
- Google API errors: Suggests retry
- Network errors: Informs and suggests retry
- Deletes processing message and provides clear feedback

### Weekly Summary

**Trigger**: Cron schedule (0 9 * * 1) - Every Monday at 9 AM
**Data Source**: Current and previous month sheets (if week spans months)
**Email Includes**:
- Total spending for past 7 days
- Transaction count
- Category breakdown table
- Payment method breakdown table
- Recent transactions list (up to 10)

## Google Sheets Structure

Each monthly sheet contains:

**Main Data Section (Rows 1-100)**:
| Date | Merchant | Category | Payment Method | Card Details | Amount | Receipt Link | Running Total |
|------|----------|----------|----------------|--------------|--------|--------------|---------------|

**Summary Section (Starting Row 102)**:
```
SUMMARY

By Category         | Amount
--------------------|------------
Groceries          | =SUMIF(...)
Clothing           | =SUMIF(...)
Eating Out         | =SUMIF(...)
Transportation     | =SUMIF(...)
Entertainment      | =SUMIF(...)
Healthcare         | =SUMIF(...)
Utilities          | =SUMIF(...)
Other              | =SUMIF(...)

TOTAL              | =SUM(...)
```

## Configuration

### Environment Variables

The workflows use these credential references:
- `{{$credentials.telegramApi}}`
- `{{$credentials.openAiApi}}`
- `{{$credentials.googleSheetsOAuth2Api}}`
- `{{$credentials.googleDriveOAuth2Api}}`
- `{{$credentials.gmailOAuth2Api}}`

### Customization Options

**Categories**: Edit in the AI prompt and summary formulas:
```
Groceries, Clothing, Eating Out, Transportation,
Entertainment, Healthcare, Utilities, Other
```

**Payment Methods**:
```
Cash, Credit Card, Debit Card
```

**Email Schedule**: Modify cron expression in Schedule Trigger node:
- Current: `0 9 * * 1` (Monday 9 AM)
- Daily: `0 9 * * *` (Every day 9 AM)
- Bi-weekly: `0 9 * * 1/2` (Every other Monday)

**Currency**: Default is CAD, modify in Parse and Validate Data node

## Usage Instructions

### Processing a Receipt

1. Open Telegram and find your bot
2. Send a photo of your receipt
3. Wait for "Processing..." message
4. Receive confirmation with:
   - Extracted expense details
   - Link to receipt in Google Drive
   - Category and payment method

### Tips for Best Results

- **Good Lighting**: Ensure receipt is well-lit
- **Full Receipt**: Capture entire receipt including total
- **Clear Focus**: Avoid blurry photos
- **Flat Surface**: Place receipt on flat surface
- **Avoid Glare**: Minimize reflections and shadows

### Viewing Summaries

**Weekly Email**:
- Arrives every Monday at 9 AM
- Contains past 7 days of spending
- Includes category and payment breakdowns

**Google Sheets**:
- Open your expense tracking spreadsheet
- Each month has its own sheet tab
- Summary section at bottom of each sheet
- All receipts linked directly from sheet

**Google Drive**:
- Organized folders: `Expenses_[Month]_[Year]`
- Receipt filenames: `receipt_[Date]_[Merchant]_[Timestamp].jpg`

## Troubleshooting

### Common Issues

**Receipt Not Processing**:
- Check Telegram bot is active
- Verify photo is clear and complete
- Ensure OpenAI API has credits
- Review n8n execution logs

**Google API Errors**:
- Verify OAuth2 credentials are valid
- Check API quotas in Google Cloud Console
- Ensure spreadsheet ID is correct
- Confirm APIs are enabled

**Missing Summary Email**:
- Check workflow is activated
- Verify cron schedule is correct
- Ensure email address is valid
- Review execution history in n8n

For detailed troubleshooting, see [Troubleshooting Guide](docs/troubleshooting.md).

## Documentation

- [Setup Guide](docs/setup-guide.md): Step-by-step installation instructions
- [Configuration Guide](docs/configuration.md): Credential and environment setup
- [Troubleshooting Guide](docs/troubleshooting.md): Common issues and solutions
- [Workflow Diagram](assets/workflow-diagram.md): Visual flow representation
- [Google Sheets Template](examples/google-sheets-template.md): Sheet structure reference

## Security Considerations

- **API Keys**: Never commit credentials to version control
- **OAuth2 Tokens**: Stored securely in n8n credentials
- **Receipt Privacy**: Ensure Google Drive sharing settings are private
- **Telegram Bot**: Consider restricting to specific chat IDs
- **Email Access**: Use OAuth2, not password authentication

## Performance

**Receipt Processing**:
- Average execution: 10-15 seconds
- OpenAI API call: 5-8 seconds
- Google Drive upload: 2-3 seconds
- Sheet update: 1-2 seconds

**Weekly Summary**:
- Execution time: 3-5 seconds
- Depends on transaction volume
- Email delivery: 1-2 seconds

## Limitations

- **Image Quality**: GPT-4 Vision accuracy depends on photo quality
- **Language Support**: Currently optimized for English receipts
- **Currency**: Single currency per workflow (configurable)
- **Google Quotas**: Subject to Google API usage limits
- **OpenAI Costs**: Each receipt costs ~$0.01-0.02 in API fees

## Future Enhancements

Potential improvements:
- [ ] Multi-currency support
- [ ] Budget alerts and warnings
- [ ] Receipt duplicate detection
- [ ] Mobile app integration
- [ ] Custom category management
- [ ] Multi-user support
- [ ] Dashboard with charts
- [ ] Tax category tagging
- [ ] Expense approval workflow
- [ ] Receipt OCR fallback option

## Contributing

Contributions are welcome! Please follow these guidelines:

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/your-feature`
3. Make your changes
4. Test thoroughly with your n8n instance
5. Commit with clear messages: `git commit -m "Add feature: description"`
6. Push to your fork: `git push origin feature/your-feature`
7. Open a Pull Request

### Development Guidelines

- Follow n8n workflow best practices
- Add clear node descriptions
- Update documentation for new features
- Test error handling scenarios
- Maintain backward compatibility

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Acknowledgments

- Built with [n8n](https://n8n.io/) - Fair-code workflow automation
- AI powered by [OpenAI GPT-4 Vision](https://openai.com/)
- Integrations: Telegram, Google Drive, Google Sheets, Gmail

## Support

- **Issues**: [GitHub Issues](https://github.com/yourusername/expense-tracker-n8n/issues)
- **Discussions**: [GitHub Discussions](https://github.com/yourusername/expense-tracker-n8n/discussions)
- **n8n Community**: [n8n Community Forum](https://community.n8n.io/)

## Changelog

### Version 1.0.0 (Initial Release)
- Receipt processing via Telegram
- AI-powered data extraction
- Google Drive integration
- Google Sheets tracking
- Weekly email summaries
- Comprehensive error handling
- Month-based organization

---

**Made with ❤️ using n8n workflow automation**
