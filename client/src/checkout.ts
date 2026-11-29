import axios from 'axios';
import toast from 'react-hot-toast';
import { API_BASE } from './config';

// Lemon Squeezy variant IDs for the two Pro plans (public identifiers, not secrets).
export const PLAN_VARIANT_IDS = { monthly: '2064307', annual: '2064330' } as const;
export type Plan = keyof typeof PLAN_VARIANT_IDS;

// Asks our server for a checkout link and goes to it. The server picks the discount from the
// buyer's real location, so no discount code ever reaches the browser. A signed-out visitor is
// asked to sign in instead.
export async function startCheckout(
    plan: Plan,
    token: string | null,
    email: string | undefined,
    onSignInNeeded: () => void,
) {
    if (!token || !email) {
        toast.error('Please sign in to upgrade.');
        onSignInNeeded();
        return;
    }

    const loadingToast = toast.loading(`Redirecting to secure ${plan} checkout...`);
    try {
        const res = await axios.post(
            `${API_BASE}/checkout`,
            { variantId: PLAN_VARIANT_IDS[plan], email },
            { headers: { 'x-auth-token': token } }
        );
        window.location.href = res.data.url;
    } catch {
        toast.dismiss(loadingToast);
        toast.error('Could not start checkout. Please try again.');
    }
}
