import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const accessMigration = readFileSync(
  'drizzle/migrations/0001_secure_submission_and_file_access.sql',
  'utf8',
);
const fileUrlFunction = readFileSync(
  'supabase/functions/challenge-file-url/index.ts',
  'utf8',
);

describe('challenge access controls', () => {
  it('removes direct team inserts that could award points or change rankings', () => {
    expect(accessMigration).toContain(
      'DROP POLICY IF EXISTS "Users can create submissions" ON public.submissions;',
    );
  });

  it('removes direct challenge-file reads and creates signed downloads server-side', () => {
    expect(accessMigration).toContain(
      'DROP POLICY IF EXISTS "Anyone can view challenge files" ON storage.objects;',
    );
    expect(fileUrlFunction).toContain('userClient.auth.getClaims(token)');
    expect(fileUrlFunction).toContain('.createSignedUrl(objectPath, 300,');
  });
});