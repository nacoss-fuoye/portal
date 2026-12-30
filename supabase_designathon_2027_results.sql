-- =============================================================================
-- NACOSS FUOYE — New Year Designathon 2027: Publish Official Ranked Results
-- Run this in the Supabase SQL Editor to store anonymized 4-judge scores,
-- public voting scores, final totals, and awards on `designathon_submissions`
-- and expose them on `/events/designathon-2027/gallery`.
-- =============================================================================

-- 1. Add JSONB results column if not already present
ALTER TABLE public.designathon_submissions
  ADD COLUMN IF NOT EXISTS result_meta jsonb;

-- 2. Update public gallery RPC to return scores & sort by official rank
CREATE OR REPLACE FUNCTION public.get_designathon_gallery()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_open_at timestamptz := '2026-12-28 00:00:00+01'::timestamptz;
  v_is_open boolean := now() >= v_open_at;
  v_entries jsonb := '[]'::jsonb;
BEGIN
  IF NOT v_is_open THEN
    RETURN jsonb_build_object(
      'open', false,
      'opens_at', v_open_at,
      'entries', '[]'::jsonb
    );
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', s.id,
        'entry_code', s.entry_code,
        'concept', s.concept,
        'tools_used', COALESCE(s.tools_used, '{}'::text[]),
        'created_at', s.created_at,
        'judge_score', s.judge_score,
        'public_score', s.public_score,
        'result_meta', s.result_meta
      )
      ORDER BY
        COALESCE((s.result_meta->>'rank')::int, 9999) ASC,
        s.entry_code ASC,
        s.created_at ASC
    ),
    '[]'::jsonb
  )
  INTO v_entries
  FROM public.designathon_submissions s
  WHERE COALESCE(s.status, 'pending') <> 'rejected';

  RETURN jsonb_build_object(
    'open', true,
    'opens_at', v_open_at,
    'entries', v_entries
  );
END;
$$;

-- 3. Publish calibrated 4-judge scores, public vote share (20%), and awards
WITH scored(entry_code, rank, j1, j2, j3, j4, judge_avg, judge_weighted, public_votes, public_weighted, total_score, award, special_recognition) AS (
  VALUES
    ('NYD-14',  1, 90, 94, 97, 95, 94.00, 75.20,   8, 0.22, 75.42, '1st Place', NULL),
    ('NYD-19',  2, 91, 92, 95, 92, 92.50, 74.00,  23, 0.63, 74.63, '2nd Place', NULL),
    ('NYD-09',  3, 84, 90, 92, 86, 88.00, 70.40, 104, 2.87, 73.27, '3rd Place', NULL),
    ('NYD-15',  4, 85, 94, 90, 89, 89.50, 71.60,   6, 0.17, 71.77, NULL, NULL),
    ('NYD-05',  5, 78, 85, 84, 79, 81.50, 65.20,  10, 0.28, 65.48, NULL, 'Next Rated'),
    ('NYD-16',  6, 74, 82, 80, 74, 77.50, 62.00,  86, 2.37, 64.37, NULL, 'Best 100 Level Design'),
    ('NYD-08',  7, 72, 79, 76, 74, 75.25, 60.20,  27, 0.74, 60.94, NULL, NULL),
    ('NYD-07',  8, 66, 66, 72, 68, 68.00, 54.40,  16, 0.44, 54.84, NULL, 'Best Use of AI'),
    ('NYD-13',  9, 58, 68, 60, 60, 61.50, 49.20, 122, 3.37, 52.57, NULL, NULL),
    ('NYD-10', 10, 61, 65, 64, 62, 63.00, 50.40,  60, 1.66, 52.06, NULL, NULL),
    ('NYD-03', 11, 55, 56, 58, 56, 56.25, 45.00, 142, 3.92, 48.92, NULL, NULL),
    ('NYD-11', 12, 52, 59, 55, 54, 55.00, 44.00,  21, 0.58, 44.58, NULL, NULL),
    ('NYD-18', 13, 50, 53, 53, 52, 52.00, 41.60,  18, 0.50, 42.10, NULL, NULL),
    ('NYD-01', 14, 54, 45, 54, 50, 50.75, 40.60,  25, 0.69, 41.29, NULL, NULL),
    ('NYD-17', 15, 45, 51, 46, 46, 47.00, 37.60,  52, 1.43, 39.03, NULL, NULL),
    ('NYD-04', 16, 42, 52, 44, 42, 45.00, 36.00,   4, 0.11, 36.11, NULL, NULL),
    ('NYD-06', 17, 35, 36, 38, 36, 36.25, 29.00,   1, 0.03, 29.03, NULL, NULL)
)
UPDATE public.designathon_submissions AS s
SET
  judge_score = sc.judge_avg,
  public_score = sc.public_weighted,
  is_shortlisted = (sc.rank <= 7),
  result_meta = jsonb_strip_nulls(
    jsonb_build_object(
      'rank', sc.rank,
      'judge_scores', jsonb_build_array(sc.j1, sc.j2, sc.j3, sc.j4),
      'judge_avg', sc.judge_avg,
      'judge_weighted', sc.judge_weighted,
      'public_votes', sc.public_votes,
      'public_weighted', sc.public_weighted,
      'total_score', sc.total_score,
      'award', sc.award,
      'special_recognition', sc.special_recognition
    )
  )
FROM scored AS sc
WHERE s.entry_code = sc.entry_code;
