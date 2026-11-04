'use strict';

// Express 4 does not forward rejected promises from async handlers; this does.
function asyncHandler(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

module.exports = { asyncHandler };
