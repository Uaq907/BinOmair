-- Drop unique on (firstName, fatherId, motherId); identity is Person.id only.
DROP INDEX IF EXISTS "Person_firstName_fatherId_motherId_key";