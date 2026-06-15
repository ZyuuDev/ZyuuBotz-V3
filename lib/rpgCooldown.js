/**
 * Get cooldown duration based on user premium status
 * Premium users get 50% cooldown reduction
 * @param {number} baseCooldown - Base cooldown in milliseconds
 * @param {object} user - User object from global.db.data.users
 * @returns {number} Adjusted cooldown in milliseconds
 */
export function getCooldown(baseCooldown, user) {
  const isPremium = user.premiumTime && Date.now() < user.premiumTime
  return isPremium ? Math.floor(baseCooldown * 0.5) : baseCooldown
}
