const MIN_SECRET_LENGTH = 32;

const insecureSecretValues = new Set([
  'bookstore_jwt_secret_key_2025',
  'bookstore_refresh_secret_key_2025',
  'change-me',
  'changeme',
  'secret',
]);

function assertStrongSecret(name: 'JWT_SECRET' | 'JWT_REFRESH_SECRET') {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new Error(`Missing required environment variable ${name}`);
  }

  if (value.length < MIN_SECRET_LENGTH || insecureSecretValues.has(value)) {
    throw new Error(
      `${name} must be at least ${MIN_SECRET_LENGTH} characters and must not use a public default value`
    );
  }
}

export function validateEnvironment() {
  if (!process.env.MONGODB_URI?.trim()) {
    throw new Error('Missing required environment variable MONGODB_URI');
  }

  assertStrongSecret('JWT_SECRET');
  assertStrongSecret('JWT_REFRESH_SECRET');

  if (process.env.JWT_SECRET === process.env.JWT_REFRESH_SECRET) {
    throw new Error('JWT_SECRET and JWT_REFRESH_SECRET must be different');
  }
}
