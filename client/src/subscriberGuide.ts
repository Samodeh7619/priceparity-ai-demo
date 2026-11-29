import { jsPDF } from 'jspdf';
import { API_BASE } from './config';

// The setup guide Pro users download as a PDF, one paragraph per entry ('' is a blank line).
export const SUBSCRIBER_GUIDE = [
  'PriceParity AI Subscriber Guide',
  '',
  'ONE-TIME SETUP',
  'Add the script once site-wide. Add the price marker to the shared product template. One script updates every marked product price on the site.',
  '',
  'IMPORTANT',
  'The script detects the visitor country and updates marked prices. It does not automatically change a payment gateway checkout.',
  '',
  '1. MARK YOUR PRODUCT PRICES',
  'Add this to every price area, or add it once to your shared product-price template:',
  '<span data-pp-price="100"></span>',
  'Replace 100 with the normal price in your base currency. Use the same base price in checkout.',
  '',
  '2. ADD THE SCRIPT ONCE',
  'Paste this once in the global header, footer, or custom-code area before </body>:',
  `<script src="${API_BASE}/widget"></script>`,
  '',
  '3. CREATE YOUR DISCOUNTS',
  'LOW = 20% off, MID = 50% off, HIGH = 70% off. Use codes created in your own payment gateway.',
  '',
  '4. CONNECT CHECKOUT',
  'Your checkout must use the same tier as the widget:',
  'NONE = normal price | LOW = 80% of base | MID = 50% of base | HIGH = 30% of base',
  'Use either a reduced amount or a coupon, never both.',
  'For reliable results, determine the country and tier on your server before creating checkout.',
  '',
  'GATEWAY NOTES',
  'Lemon Squeezy: use checkout_data.discount_code or a server-created checkout.',
  'Stripe: use Checkout, Payment Links, or a server-created session with a promotion code.',
  'Paystack: initialize the final amount on your server and verify the transaction.',
  'Paddle: use its checkout integration and confirm payment with webhooks.',
  'Gumroad: use separate links or coupons and verify the final amount.',
  'Shopify: use discount URLs, automatic discounts, Functions, or a custom app.',
  '',
  '5. TEST BEFORE LAUNCH',
  'HIGH country: widget and checkout must charge 30% of the base price.',
  'MID country: widget and checkout must charge 50% of the base price.',
  'LOW country: widget and checkout must charge 80% of the base price.',
  'NONE country: widget and checkout must charge the normal price.',
  'Also check taxes, currency conversion, rounding, mobile layout, and private browsing.',
  '',
  'TROUBLESHOOTING',
  'Invalid discount: confirm the code is active, applies to the product, and has not expired.',
  'Different widget and checkout totals: use the same server-side tier, currency, and rounding rules.',
  'Many products: add the marker to the shared product template and load the script only once.',
  '',
  'Support: support@example.com'
];

// Builds the guide as an A4 PDF, starting a new page when the text reaches the bottom margin,
// and saves it as priceparity-subscriber-guide.pdf.
export function downloadSubscriberGuide() {
  const pdf = new jsPDF();
  const pageWidth = pdf.internal.pageSize.getWidth() - 28;
  let y = 18;
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  SUBSCRIBER_GUIDE.forEach((paragraph) => {
    const lines = pdf.splitTextToSize(paragraph, pageWidth);
    if (y + lines.length * 5 > 280) {
      pdf.addPage();
      y = 18;
    }
    pdf.text(lines, 14, y);
    y += lines.length * 5 + 2;
  });
  pdf.save('priceparity-subscriber-guide.pdf');
}
