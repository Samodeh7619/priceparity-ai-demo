export interface PricingResult {
    suggestedPrice: number;
    discountPercentage: number;
    multiplier: number;
    productName: string;
    localizedPitch: string;
    localPriceFormatted?: string;
    countryName?: string;
    isPro?: boolean;
}

// A signed-in user, as returned by /api/auth/me and /api/auth/google.
export interface User {
    _id?: string;
    username: string;
    email: string;
    isPro: boolean;
    proExpiry?: string;
}

// A saved strategy, as returned by /api/strategies.
export interface Strategy {
    _id: string;
    productName: string;
    originalPrice: number;
    suggestedPrice: number;
    country: string;
    pitch: string;
    createdAt: string;
}

// A country the user can choose in the optimizer, as returned by /api/countries.
export interface Country {
    code: string;
    name: string;
}
