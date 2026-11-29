import User from '../models/User.js';

// Lemon Squeezy subscription events that change a user's Pro access.
export const SUBSCRIPTION_EVENTS = ['subscription_created', 'subscription_updated', 'subscription_cancelled', 'subscription_expired'];

// Refund events. A full refund ends Pro straight away; a partial refund keeps access.
export const REFUND_EVENTS = ['order_refunded', 'subscription_payment_refunded'];

// Extra time after the renewal date, so a renewal payment that arrives a little late does not cut access.
export const RENEWAL_GRACE_MS = 2 * 24 * 60 * 60 * 1000;

// The Pro access a subscription event gives, worked out from Lemon Squeezy's own status and dates.
export function accessForSubscription(eventName: string, attributes: any): Record<string, unknown> {
    if (eventName === 'subscription_expired' || ['expired', 'unpaid', 'paused'].includes(attributes.status)) {
        return { isPro: false };
    }
    if (attributes.status === 'cancelled' && attributes.ends_at) {
        return { isPro: true, proExpiry: new Date(attributes.ends_at) };   // paid until the period ends
    }
    if (attributes.renews_at) {
        return { isPro: true, proExpiry: new Date(new Date(attributes.renews_at).getTime() + RENEWAL_GRACE_MS) };
    }
    return { isPro: true };
}

// Applies a Lemon Squeezy subscription event to its user. Events older than the last one applied
// are ignored, so retries and out-of-order deliveries cannot shorten access, and so are later events
// of a subscription that was refunded. Returns null when the event was ignored.
export async function applySubscriptionEvent(userId: string, eventName: string, subscription: any) {
    const updatedAt = new Date(subscription.attributes.updated_at);
    if (Number.isNaN(updatedAt.getTime())) return null;

    return User.findOneAndUpdate(
        {
            _id: userId,
            refundedSubscriptionId: { $ne: String(subscription.id) },
            $or: [
            { subscriptionUpdatedAt: { $exists: false } },
            { subscriptionUpdatedAt: null },
            { subscriptionUpdatedAt: { $lt: updatedAt } },
            ],
        },
        {
            ...accessForSubscription(eventName, subscription.attributes),
            subscriptionId: String(subscription.id),
            subscriptionUpdatedAt: updatedAt,
        },
        { returnDocument: 'after' }
    );
}

// Ends Pro for the purchase a full refund belongs to: the order that gave access, or the
// subscription the refunded payment was for. That subscription's later events are then ignored,
// so cancelling it after the refund does not give access back. Returns null when nothing matched.
export async function applyRefund(eventName: string, data: any) {
    const purchase = eventName === 'order_refunded'
        ? { lastPaymentReference: String(data.id ?? '') }
        : { subscriptionId: String(data.attributes.subscription_id ?? '') };
    if (!Object.values(purchase)[0]) return null;

    const user = await User.findOne(purchase);
    if (!user) return null;
    return User.findByIdAndUpdate(
        user._id,
        { isPro: false, proExpiry: new Date(), refundedSubscriptionId: user.subscriptionId },
        { returnDocument: 'after' }
    );
}

// When Pro bought with a one-off order ends: a year for the annual variant, 30 days otherwise.
export function orderExpiry(variantId: string, now = new Date()) {
    const expiry = new Date(now);
    const annualVariantId = process.env.LEMON_SQUEEZY_ANNUAL_VARIANT_ID;
    if (annualVariantId && variantId === annualVariantId) {
        expiry.setUTCFullYear(expiry.getUTCFullYear() + 1);
    } else {
        expiry.setUTCDate(expiry.getUTCDate() + 30);
    }
    return expiry;
}

// Gives Pro for an order, once per order id. Returns null when this order was already applied.
export async function applyOrder(userId: string, orderId: string, expiry: Date) {
    return User.findOneAndUpdate(
        { _id: userId, lastPaymentReference: { $ne: orderId } },
        { isPro: true, proExpiry: expiry, lastPaymentReference: orderId },
        { returnDocument: 'after' }
    );
}
