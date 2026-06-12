import { isCelebrateError } from 'celebrate';
import createHttpError from 'http-errors';

export default function errorMiddleware(err, req, res, next) {
  if (isCelebrateError(err)) {
    const detail = err.details.get('body') || err.details.get('query') || err.details.get('params');
    return res.status(400).json({ error: detail?.message ?? 'Validation error' });
  }

  if (err.code === 'P2025') return res.status(404).json({ error: 'Not found' });
  if (err.code === 'P2002') return res.status(409).json({ error: 'Duplicate entry' });
  if (err.code === 'P2003') return res.status(400).json({ error: 'Foreign key constraint failed' });

  // MySQL trigger SIGNAL SQLSTATE '45000'
  if (err.message?.includes('SQLSTATE[45000]') || err.meta?.message?.includes('45000') ||
      (err.code === 'P2010' && err.meta?.message)) {
    const msg = extractTriggerMessage(err);
    return res.status(422).json({ error: msg });
  }

  // mysql2 raw query trigger errors
  if (err.sqlState === '45000' || err.errno === 1644) {
    return res.status(422).json({ error: err.sqlMessage || err.message });
  }

  // ER_TABLEACCESS_DENIED / ER_COLUMNACCESS_DENIED
  if (err.code === 'ER_TABLEACCESS_DENIED_ERROR' || err.code === 'ER_COLUMNACCESS_DENIED_ERROR') {
    return res.status(403).json({ error: 'Access denied for this role' });
  }

  if (createHttpError.isHttpError(err)) {
    return res.status(err.status).json({ error: err.message });
  }

  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
}

function extractTriggerMessage(err) {
  const raw = err.meta?.message || err.message || '';
  const match = raw.match(/SIGNAL:\s*(.+)/i) || raw.match(/45000[^:]*:\s*(.+)/i);
  return match ? match[1].trim() : raw.trim();
}
