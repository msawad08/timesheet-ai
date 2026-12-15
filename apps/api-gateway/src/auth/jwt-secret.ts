/**
 * Returns the JWT signing secret. Fails closed: there is no built-in fallback,
 * so a missing JWT_SECRET stops the service from starting instead of signing
 * tokens with a publicly known key.
 */
export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.trim().length < 16) {
    throw new Error('JWT_SECRET must be set to a value of at least 16 characters');
  }
  return secret;
}
