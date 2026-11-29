import { Router, Response } from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { calculatePPPPrice } from '../pricingEngine.js';
import { generateLocalizedPitch } from '../aiEngine.js';
import Strategy from '../models/Strategy.js';
import User from '../models/User.js';

const router = Router();

// Checks a POST /api/calculate body. Returns the message to send back, or null when it is valid.
export function validateCalculateInput(body: any): string | null {
    const { price, country, productName } = body ?? {};
    if (!Number.isFinite(price) || price <= 0 || price > 100000000) {
        return "Price must be a positive number.";
    }
    if (typeof country !== 'string' || !/^[A-Z]{2}$/i.test(country)) {
        return "Country must be a two-letter country code.";
    }
    if (typeof productName !== 'string' || productName.trim().length < 1 || productName.length > 200) {
        return "Product name is required and must be under 200 characters.";
    }
    return null;
}

// POST /api/calculate: the local price for a product, an AI pitch for Pro users (an upgrade
// message for others), saved to the user's strategy history.
router.post('/', protect, async (req: any, res: Response) => {
    const { price, country, productName } = req.body;
    try {
        const invalid = validateCalculateInput(req.body);
        if (invalid) return res.status(400).json({ message: invalid });
        const user = await User.findById(req.user.id);
        if (!user) return res.status(404).json({ message: "User not found" });

        const result = calculatePPPPrice(price, country);
        let pitch = "Upgrade to Pro to unlock AI Marketing Pitches ";
        
        if (user.isPro) {
            pitch = await generateLocalizedPitch(productName, result.localPriceFormatted, result.suggestedPrice, country);
        }

        const newStrategy = new Strategy({
            user: user._id,
            productName,
            originalPrice: price,
            suggestedPrice: result.suggestedPrice,
            country,
            pitch
        });
        await newStrategy.save();

        res.json({ ...result, productName, localizedPitch: pitch, isPro: user.isPro });
    } catch (error) {
        res.status(500).json({ error: "Error generating strategy" });
    }
});

export default router;
