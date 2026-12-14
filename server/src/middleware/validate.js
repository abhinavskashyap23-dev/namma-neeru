import { z } from 'zod';
import { ApiError } from './error.js';

// Every body and query is parsed against a schema. Unknown keys are dropped and
// values are forced to plain types, which also blocks NoSQL operator injection.
export const validate = (schema, source = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[source] ?? {});
  if (!result.success) {
    const fields = {};
    for (const issue of result.error.issues) fields[issue.path.join('.') || 'form'] ??= issue.message;
    throw new ApiError(400, Object.values(fields)[0], fields);
  }
  req[source === 'body' ? 'input' : 'filter'] = result.data;
  next();
};

export function checkId(req, res, next, id) {
  if (!/^[a-f\d]{24}$/i.test(id)) throw new ApiError(404, 'Not found');
  next();
}

export const pageQuery = { page: z.coerce.number().int().min(1).max(10000).default(1) };

export const text = (label, min, max) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .min(min, min === 1 ? `${label} is required` : `${label} must be at least ${min} characters`)
    .max(max, `${label} must be at most ${max} characters`);
