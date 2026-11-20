'use strict';

// Invalid input. `field` optionally names the request parameter at fault.
class ValidationError extends Error {
  constructor(message, field = null) {
    super(message);
    this.name = 'ValidationError';
    this.field = field;
  }
}

// A well-formed request for something that does not exist. `field` names the
// request parameter that is out of range, so the client can point at it.
class NotFoundError extends Error {
  constructor(message, field = null) {
    super(message);
    this.name = 'NotFoundError';
    this.field = field;
  }
}

module.exports = { ValidationError, NotFoundError };
