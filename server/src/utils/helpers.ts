// Helper to generate order code: DH + YYYYMMDD + 3-digit sequence
export const generateOrderCode = (): string => {
  const now = new Date();
  const dateStr = now.getFullYear().toString() +
    String(now.getMonth() + 1).padStart(2, '0') +
    String(now.getDate()).padStart(2, '0');
  const rand = Math.floor(Math.random() * 900) + 100;
  return `DH${dateStr}${rand}`;
};

// Membership tier thresholds
export const MEMBERSHIP_TIERS = {
  than_thiet: { min: 0, max: 99, discount: 0 },
  bac: { min: 100, max: 499, discount: 2 },
  vang: { min: 500, max: 1999, discount: 5 },
  kim_cuong: { min: 2000, max: Infinity, discount: 10 },
} as const;

export const getTierFromPoints = (points: number): string => {
  if (points >= 2000) return 'kim_cuong';
  if (points >= 500) return 'vang';
  if (points >= 100) return 'bac';
  return 'than_thiet';
};

export const getMembershipDiscount = (tier: string): number => {
  const tierInfo = MEMBERSHIP_TIERS[tier as keyof typeof MEMBERSHIP_TIERS];
  return tierInfo ? tierInfo.discount : 0;
};

// Tier hierarchy for voucher comparison
export const TIER_HIERARCHY: Record<string, number> = {
  than_thiet: 0,
  bac: 1,
  vang: 2,
  kim_cuong: 3,
};

export const isTierEligible = (userTier: string, requiredTier: string): boolean => {
  return (TIER_HIERARCHY[userTier] || 0) >= (TIER_HIERARCHY[requiredTier] || 0);
};
