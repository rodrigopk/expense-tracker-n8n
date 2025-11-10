# Sample Receipt

This is a placeholder for sample receipt images.

## Usage

To test the expense tracking workflow:

1. Take a clear photo of a receipt
2. Send it to your Telegram bot
3. Wait for processing confirmation

## Receipt Quality Tips

For best results, ensure your receipt photo has:

- **Good lighting**: Avoid shadows and dark areas
- **Full receipt**: Capture the entire receipt including:
  - Store name
  - Date and time
  - Items purchased
  - Subtotal, tax, and **total amount** (most important)
  - Payment method (if visible)
- **Clear focus**: Text should be sharp and readable
- **Flat surface**: Place receipt on a flat surface to avoid distortion
- **Minimal glare**: Avoid reflections from overhead lights
- **Adequate resolution**: Use high-quality camera setting

## Example Receipt Format

```
═══════════════════════════════════
        WALMART SUPERCENTER
        123 Main Street
        Anytown, ST 12345
        (555) 123-4567

        Date: 01/15/2025
        Time: 14:23:45
        Receipt #: 1234-5678-9012
───────────────────────────────────
Milk 1% Gallon             $3.99
Bread Whole Wheat          $2.49
Bananas (2.5 lbs)          $1.87
Chicken Breast (3 lbs)     $14.97
Pasta Sauce                $3.29
Spaghetti Noodles          $1.99
Frozen Pizza               $5.99
Orange Juice               $4.49
───────────────────────────────────
SUBTOTAL                  $39.08
TAX (6%)                   $2.34
───────────────────────────────────
TOTAL                     $41.42
───────────────────────────────────
VISA ****1234             $41.42
APPROVED

Thank you for shopping at Walmart!
═══════════════════════════════════
```

## Expected AI Extraction

From the above receipt, the AI should extract:

```json
{
  "total_cost": 41.42,
  "currency": "CAD",
  "category": "Groceries",
  "payment_method": "Credit Card",
  "card_last_4": "1234",
  "card_flag": "Visa",
  "merchant_name": "Walmart Supercenter",
  "date": "2025-01-15"
}
```

## Common Receipt Types

### Restaurant Receipt

```
═══════════════════════════════════
        THE COFFEE HOUSE
        456 Oak Avenue

        Server: Sarah
        Table: 12
        Date: 01/14/2025 10:30 AM
───────────────────────────────────
Cappuccino Large              $5.50
Croissant                     $3.99
Latte                         $5.00
Muffin                        $3.50
───────────────────────────────────
SUBTOTAL                     $17.99
TAX                           $1.44
───────────────────────────────────
TOTAL                        $19.43
───────────────────────────────────
Mastercard ****5678          $19.43

Tip: $________

Thank you! Please visit again!
═══════════════════════════════════
```

Expected extraction:
- Category: "Eating Out"
- Merchant: "The Coffee House"
- Payment: "Credit Card"
- Card: "Mastercard ****5678"

### Gas Station Receipt

```
═══════════════════════════════════
        SHELL
        789 Highway 1

        Date: 01/13/2025
        Time: 08:15:22
───────────────────────────────────
Pump #: 3
Grade: Regular Unleaded
Gallons: 12.5
Price/Gal: $3.60
───────────────────────────────────
FUEL TOTAL                   $45.00
───────────────────────────────────
DEBIT CARD ****9012          $45.00
APPROVED - PIN VERIFIED

Thank you for choosing Shell!
═══════════════════════════════════
```

Expected extraction:
- Category: "Transportation"
- Merchant: "Shell"
- Payment: "Debit Card"
- Card: "****9012"

## Testing Checklist

When testing the workflow:

- [ ] Receipt total is extracted correctly
- [ ] Merchant name is identified
- [ ] Date is in YYYY-MM-DD format
- [ ] Category is appropriate
- [ ] Payment method is detected
- [ ] Receipt uploads to Google Drive
- [ ] Entry appears in Google Sheets
- [ ] Receipt link works
- [ ] Summary formulas update
- [ ] Success message shows all details

## Troubleshooting Poor Extractions

If the AI fails to extract data correctly:

1. **Try a clearer photo**: Better lighting, higher resolution
2. **Manually crop**: Focus on just the receipt, remove background
3. **Straighten**: Ensure receipt is not at an angle
4. **Check receipt condition**: Faded receipts may not work well
5. **Consider manual entry**: For difficult receipts, add data manually to the sheet

## Privacy Note

**Never commit actual receipt images to version control!**

Receipts may contain:
- Full credit card numbers (if visible)
- Personal information
- Purchase history
- Location data

Always use test/sample receipts for documentation purposes only.

---

**For testing**: Use generic test receipts or create mock receipts for demonstration purposes.
