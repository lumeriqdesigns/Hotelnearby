import { describe, expect, it } from 'vitest';
import { fail, ok, type ActionResult } from '@/lib/result';

describe('server action results', () => {
  it('creates a typed success result', () => {
    const result: ActionResult<{ id: string }> = ok({ id: 'abc' });
    expect(result).toEqual({ ok: true, data: { id: 'abc' } });
  });
  it('creates a failure result without field errors', () => {
    expect(fail('Something went wrong')).toEqual({ ok: false, error: 'Something went wrong' });
  });
  it('creates a failure result with field errors', () => {
    expect(fail('Check the form', { email: 'Enter a valid email.' })).toEqual({
      ok: false,
      error: 'Check the form',
      fieldErrors: { email: 'Enter a valid email.' },
    });
  });
});
