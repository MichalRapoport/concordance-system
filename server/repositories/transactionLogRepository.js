'use strict';

async function insertLogEntry(client, { actor, action, entityType, entityId, details, status, error }) {
  await client.query(
    `INSERT INTO transactions_log
       (user_id, user_email, action, entity_type, entity_id, details, status, error)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      actor?.id ?? null,
      actor?.email ?? null,
      action,
      entityType ?? null,
      entityId ?? null,
      details ?? {},
      status,
      error ?? null,
    ]
  );
}

module.exports = { insertLogEntry };
