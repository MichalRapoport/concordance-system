'use strict';

const jwt = require('jsonwebtoken');
const jwksRsa = require('jwks-rsa');
const { logger } = require('#utils/logger');

const tenantId = process.env.AZURE_TENANT_ID;
const clientId = process.env.AZURE_CLIENT_ID;

if (!tenantId || !clientId) {
  logger.warn('AZURE_TENANT_ID / AZURE_CLIENT_ID not set — auth middleware will be skipped');
}

const jwksClient = tenantId
  ? jwksRsa({
      jwksUri: `https://login.microsoftonline.com/${tenantId}/discovery/v2.0/keys`,
      cache: true,
      rateLimit: true,
    })
  : null;

function getKey(header, callback) {
  jwksClient.getSigningKey(header.kid, (err, key) => {
    if (err) return callback(err);
    callback(null, key.getPublicKey());
  });
}

function requireAuth(req, res, next) {
  if (!tenantId || !clientId) return next();

  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ ok: false, error: 'missing or invalid Authorization header' });
  }

  const token = authHeader.slice(7);
  const validIssuers = [
    `https://login.microsoftonline.com/${tenantId}/v2.0`,
    `https://sts.windows.net/${tenantId}/`,
  ];

  // Accept both `api://<clientId>` (v2 scope-based tokens) and bare `<clientId>` (v1 tokens).
  const validAudiences = [`api://${clientId}`, clientId];

  jwt.verify(
    token,
    getKey,
    {
      audience: validAudiences,
      issuer: validIssuers,
      algorithms: ['RS256'],
    },
    (err, decoded) => {
      if (err) {
        logger.warn('Token verification failed:', err.message);
        return res.status(401).json({ ok: false, error: 'invalid or expired token' });
      }
      req.user = { oid: decoded.oid, name: decoded.name, email: decoded.preferred_username };
      next();
    },
  );
}

module.exports = { requireAuth };
