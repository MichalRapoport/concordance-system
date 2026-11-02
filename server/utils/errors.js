'use strict';

// Typed error so the route layer can map validation failures to HTTP 400.
class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
  }
}

module.exports = { ValidationError };
