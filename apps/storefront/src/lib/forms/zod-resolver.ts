import type { FieldErrors, FieldValues, Resolver } from 'react-hook-form';

type Schema = {
  safeParse: (v: unknown) => { success: true; data: unknown } | { success: false; error: { issues: Array<{ path: PropertyKey[]; message: string; code?: string }> } };
};

/** Small zod resolver that works with zod 4 (the packaged one does not). */
export function zodResolver<T extends FieldValues>(schema: Schema): Resolver<T> {
  return async values => {
    const result = schema.safeParse(values);
    if (result.success) return { values: result.data as T, errors: {} };
    const errors: Record<string, any> = {};
    for (const issue of result.error.issues) {
      const path = issue.path.map(String);
      if (!path.length) continue;
      let cursor = errors;
      for (let i = 0; i < path.length; i++) {
        const p = path[i];
        if (i === path.length - 1) {
          if (!cursor[p]) cursor[p] = { type: issue.code || 'validation', message: issue.message };
        } else cursor = cursor[p] = cursor[p] || {};
      }
    }
    return { values: {}, errors: errors as FieldErrors<T> };
  };
}
