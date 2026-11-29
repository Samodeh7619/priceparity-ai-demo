import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import crypto from 'crypto';
import geoip from 'geoip-lite';
import mongoose from 'mongoose';

// 1. Imports from local files
import { calculatePPPPrice, getCountryList, pppData } from './pricingEngine.js';
import authRoutes from './routes/auth.js';
import calculateRoutes from './routes/calculate.js';
import { protect } from './middleware/authMiddleware.js';
// ADDED THIS IMPORT: Pulling the checkout initializer from your lemonsqueezy.ts helper
import { createLemonSqueezyCheckout } from './lemonsqueezy.js'; 
import { isAnonymousIp } from './proxyCheck.js';
import {
    REFUND_EVENTS, SUBSCRIPTION_EVENTS, applyOrder, applyRefund, applySubscriptionEvent, orderExpiry,
} from './services/subscriptions.js';
// 2. Database Models
import Strategy from './models/Strategy.js';

dotenv.config({ quiet: true });
const app = express();

// On Render each request passes three proxies before reaching the app: Cloudflare's edge,
// Render's load balancer, and a local proxy in the container. Each appends to X-Forwarded-For.
// Trusting exactly that many hops makes req.ip the visitor's real address; anything a visitor
// writes into the header themselves sits further left and is ignored. Set TRUST_PROXY_HOPS=3 on Render.
app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS ?? 1));

const isProduction = process.env.NODE_ENV === 'production';
const testCountryEnabled = process.env.ALLOW_TEST_COUNTRY === 'true' && !isProduction;

app.use(cors({
    origin: ["http://localhost:5173"],
    credentials: true
}));

app.use(express.json({
    verify: (req: any, _res: any, buf: Buffer) => { req.rawBody = buf; }
}));

app.get('/health', (_req: Request, res: Response) => {
    const databaseReady = mongoose.connection.readyState === 1;
    res.status(databaseReady ? 200 : 503).json({
        status: databaseReady ? 'ok' : 'degraded',
        database: databaseReady ? 'connected' : 'disconnected'
    });
});

// --- ROUTES ---

app.post('/api/webhook/lemonsqueezy', async (req: any, res: any) => {
    try {
        if (!process.env.LEMON_SQUEEZY_WEBHOOK_SECRET || !req.rawBody) {
            return res.status(503).send('Webhook is not configured');
        }
        const hmac = crypto.createHmac('sha256', process.env.LEMON_SQUEEZY_WEBHOOK_SECRET || "");
        const digest = Buffer.from(hmac.update(req.rawBody).digest('hex'), 'utf8');
        const signature = Buffer.from(req.get('X-Signature') || '', 'utf8');

        if (digest.length !== signature.length || !crypto.timingSafeEqual(digest, signature)) {
            return res.status(401).send('Invalid signature');
        }

        const { data, meta } = req.body;
        if (!meta || !data?.attributes) {
            return res.status(400).send('Invalid webhook payload');
        }
        
        const eventName = meta.event_name;
        if (REFUND_EVENTS.includes(eventName)) {
            if (data.attributes.refunded !== true) return res.status(200).send('Partial refund, access kept');
            const refundedUser = await applyRefund(eventName, data);
            if (!refundedUser) return res.status(200).send('No matching purchase');
            console.log(`Success: ${eventName} ended Pro for account ${refundedUser._id}`);
            return res.status(200).send('OK');
        }

        const isOrder = eventName === 'order_created';
        const isSubscription = SUBSCRIPTION_EVENTS.includes(eventName);

        if (isOrder || isSubscription) {
            const userId = meta.custom_data?.user_id;

            if (!userId) {
                console.error("Webhook Error: Missing user_id in metadata custom fields.");
                return res.status(400).send('Missing user configuration details');
            }
            if (!mongoose.Types.ObjectId.isValid(userId)) {
                console.error("Webhook Error: user_id is not a valid id.");
                return res.status(400).send('Invalid user configuration details');
            }

            if (isSubscription) {
                const updatedUser = await applySubscriptionEvent(userId, eventName, data);
                if (!updatedUser) return res.status(200).send('Already processed');
                console.log(`Success: ${eventName} applied to account ${userId}`);
                return res.status(200).send('OK');
            }

            // Order events carry the variant on the first order item.
            const expiryDate = orderExpiry(String(data.attributes.first_order_item?.variant_id ?? ''));

            const eventId = String(data.id || '');
            if (!eventId) return res.status(400).send('Missing webhook event ID');

            const updatedUser = await applyOrder(userId, eventId, expiryDate);
            if (!updatedUser) return res.status(200).send('Already processed');

            console.log(`Success: Account ${userId} upgraded to Pro. Expires on: ${expiryDate.toISOString()}`);
        }
        
        res.status(200).send('OK');
    } catch (err: any) { 
        console.error("Webhook Processing Exception:", err.message);
        res.status(500).send('Internal Error'); 
    }
});

app.get('/api/strategies', protect, async (req: any, res: Response) => {
    try {
        const history = await Strategy.find({ user: req.user.id }).sort({ createdAt: -1 });
        res.json(history);
    } catch (error) { res.status(500).json({ message: "Error" }); }
});

app.get('/api/countries', (_req: Request, res: Response) => res.json(getCountryList()));

app.get('/api/widget', async (req: any, res: any) => {
  try {
        const originalPrice = req.query.price === undefined ? 12 : Number(req.query.price);
        if (!Number.isFinite(originalPrice) || originalPrice <= 0 || originalPrice > 100000000) {
            return res.status(400).send('Invalid price');
        }
    const clientIp = req.ip || "";
    const geo = geoip.lookup(clientIp);

        const requestedTestCountry = (req.query.test_country as string)?.toUpperCase();
        if (requestedTestCountry && !testCountryEnabled) {
            return res.status(400).send('Test country is disabled');
        }
        let countryCode = requestedTestCountry || (geo?.country || "US");

        // A visitor behind a VPN, proxy or Tor sees the same full price as one whose country is
        // unknown. Only visitors who would get a discount are looked up, to save proxycheck.io queries.
        const geoTier = calculatePPPPrice(originalPrice, countryCode)?.discountTier;
        if (!requestedTestCountry && geoTier && geoTier !== 'NONE' && await isAnonymousIp(clientIp)) {
            countryCode = "US";
        }
    const result = calculatePPPPrice(originalPrice, countryCode) || {} as any;

    const tierMultipliers: Record<string, number> = {
      NONE: 1,      
      LOW: 0.8,     
      MID: 0.5,     
      HIGH: 0.3     
    };

    const verifiedTier = (result.discountTier as string) || "NONE";
    const pppMultiplier = tierMultipliers[verifiedTier] ?? 1;

    const countryConfig = pppData[countryCode];
    const currentRate = countryConfig && typeof countryConfig.rate === 'number' ? countryConfig.rate : 1;
    
    const symbol = result.symbol || "$";
    const countryName = result.countryName || "your country";

    res.setHeader('Content-Type', 'application/javascript');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.send(`
      (function() {
        const urlParams = new URLSearchParams(window.location.search);
        const urlTestCountry = urlParams.get('test_country');
        const currentScriptUrl = new URL(document.currentScript.src);

        if (urlTestCountry && !currentScriptUrl.searchParams.get('test_country')) {
          const newScript = document.createElement('script');
          newScript.src = currentScriptUrl.origin + currentScriptUrl.pathname + '?price=${originalPrice}&test_country=' + urlTestCountry;
          document.body.appendChild(newScript);
          return;
        }

        function inject() {
          const targets = document.querySelectorAll('[data-pp-price]');
          targets.forEach(el => {
            if (el.getAttribute('data-pp-done') === 'true') return;
            
            const p = parseFloat(el.getAttribute('data-pp-price'));
            if (isNaN(p)) return;

            const localValue = Math.round(p * ${pppMultiplier} * ${currentRate});
            if (isNaN(localValue)) return;

            const formatted = "${symbol} " + localValue.toLocaleString();
            const isSmall = (el.offsetWidth || el.parentElement.offsetWidth || 300) < 250;
            const message = isSmall ? ' Pay <b>' + formatted + '</b>' : ' Residents of ${countryName} pay only <b>' + formatted + '</b>';
            
            el.innerHTML = message;
            el.style.cssText = "display: flex !important; width: 100% !important; flex-basis: 100% !important; margin-top: 8px !important; color: #2563eb !important; font-size: 11px !important; font-family: system-ui, sans-serif !important; border-top: 1px dashed rgba(37,99,235,0.2) !important; padding-top: 8px !important; line-height: 1.2 !important; white-space: normal !important;";
            el.setAttribute('data-pp-done', 'true');
          });
        }

        document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', inject) : inject();
        setInterval(inject, 1500);
      })();
    `);
  } catch (e) {
    res.status(500).send("");
  }
});

// Environment variables holding the Lemon Squeezy discount code for each PPP tier.
const DISCOUNT_CODE_ENV: Record<string, string> = {
    LOW: 'LEMON_SQUEEZY_DISCOUNT_LOW',
    MID: 'LEMON_SQUEEZY_DISCOUNT_MID',
    HIGH: 'LEMON_SQUEEZY_DISCOUNT_HIGH',
};

// --- NEW CHECKOUT ROUTE INTEGRATED FLUIDLY HERE ---
app.post('/api/checkout', protect, async (req: any, res: any) => {
    try {
        const { variantId, email } = req.body;
        if (typeof variantId !== 'string' || !/^\d+$/.test(variantId)) {
            return res.status(400).json({ error: "A valid Lemon Squeezy variant ID is required." });
        }
        if (typeof email !== 'string' || !email.includes('@') || email.length > 320) {
            return res.status(400).json({ error: "A valid email is required." });
        }
        // Accessing the verified user ID from your protect authentication middleware context safely
        const userId = req.user?.id; 
        if (!userId) {
            return res.status(401).json({ error: "User authentication identification failed." });
        }
        // The discount comes from where the buyer actually is (req.ip, see 'trust proxy'),
        // never from the request body, so a client cannot pick its own discount.
        const geo = geoip.lookup(req.ip || "");
        const { discountTier } = calculatePPPPrice(1, geo?.country || "US");
        // The annual plan is already discounted, so it never gets a tier code on top.
        const isAnnual = variantId === process.env.LEMON_SQUEEZY_ANNUAL_VARIANT_ID;
                const codeEnv = DISCOUNT_CODE_ENV[discountTier];
        // A buyer behind a VPN, proxy or Tor pays full price. Only buyers who would get a
        // discount are looked up, to save proxycheck.io queries.
        const wouldGetDiscount = !isAnnual && Boolean(codeEnv);
        const behindVpn = wouldGetDiscount && await isAnonymousIp(req.ip || "");
        const appliedCode = wouldGetDiscount && !behindVpn ? process.env[codeEnv] || "" : "";
        const checkoutUrl = await createLemonSqueezyCheckout(
            process.env.LEMON_SQUEEZY_STORE_ID || "",
            variantId,
            email,
            userId,
            appliedCode // Forward the mapped coupon string directly to the API generator
        );
        return res.json({ url: checkoutUrl });
        } catch (error: any) {
        console.error("Checkout Error:", error.message);
        return res.status(500).json({ error: error.message });
    }
});

// --- SERVER INSTANTIATION CONFIGURATIONS ---
app.use('/api/auth', authRoutes);
app.use('/api/calculate', calculateRoutes);

export default app;