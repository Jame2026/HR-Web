-- Documents use a folder ID as their category. Allow custom folders created by
-- administrators; API validation checks that the category references a folder
-- in the document's branch scope.
ALTER TABLE public.documents
  DROP CONSTRAINT IF EXISTS documents_category_check;
