import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { DESIGNATHON_CONFIG } from '@/data/designathon-2027';

export const dynamic = 'force-dynamic';

export async function GET() {
   try {
      const supabase = await createClient();

      const { data, error } = await supabase.rpc('get_designathon_gallery');

      if (error) {
         console.error('get_designathon_gallery RPC error:', error);
         return NextResponse.json(
            {
               open: false,
               opensAt: DESIGNATHON_CONFIG.votingOpenIso,
               entries: [],
               error: 'Gallery is not ready yet.',
            },
            { status: 500 }
         );
      }

      const opensAt = data?.opens_at || DESIGNATHON_CONFIG.votingOpenIso;
      const isPastOpenTime = Date.now() >= new Date(opensAt).getTime();

      if (!data?.open || data?.is_preview || !isPastOpenTime) {
         return NextResponse.json({
            open: false,
            opensAt,
            entries: [],
         });
      }

      const rawEntries = Array.isArray(data.entries) ? data.entries : [];

      const entries = rawEntries
         .map((item, idx) => {
            const meta =
               item.result_meta && typeof item.result_meta === 'object'
                  ? item.result_meta
                  : null;
            const rank =
               meta && Number.isFinite(Number(meta.rank)) ? Number(meta.rank) : null;

            return {
               id: item.id,
               entryCode: item.entry_code || `NYD-${String(idx + 1).padStart(2, '0')}`,
               concept: item.concept || '',
               toolsUsed: Array.isArray(item.tools_used) ? item.tools_used : [],
               // Served by id: storage paths contain Matric / JAMB numbers and must stay on the server
               imageUrl: `/api/designathon/gallery/image/${item.id}`,
               result: meta
                  ? {
                       rank,
                       judgeScores: Array.isArray(meta.judge_scores)
                          ? meta.judge_scores.map(Number)
                          : [],
                       judgeAvg:
                          meta.judge_avg != null
                             ? Number(meta.judge_avg)
                             : item.judge_score != null
                               ? Number(item.judge_score)
                               : null,
                       judgeWeighted:
                          meta.judge_weighted != null ? Number(meta.judge_weighted) : null,
                       publicVotes:
                          meta.public_votes != null ? Number(meta.public_votes) : null,
                       publicWeighted:
                          meta.public_weighted != null
                             ? Number(meta.public_weighted)
                             : item.public_score != null
                               ? Number(item.public_score)
                               : null,
                       totalScore:
                          meta.total_score != null ? Number(meta.total_score) : null,
                       award: meta.award || null,
                       specialRecognition: meta.special_recognition || null,
                    }
                  : null,
            };
         })
         .sort((a, b) => {
            const rankA = a.result?.rank ?? 9999;
            const rankB = b.result?.rank ?? 9999;
            if (rankA !== rankB) return rankA - rankB;
            return a.entryCode.localeCompare(b.entryCode);
         });

      const hasResults = entries.some((item) => item.result?.rank != null);

      return NextResponse.json({
         open: true,
         hasResults,
         opensAt,
         entries,
      });
   } catch (err) {
      console.error('Designathon gallery API error:', err);
      return NextResponse.json(
         {
            open: false,
            opensAt: DESIGNATHON_CONFIG.votingOpenIso,
            entries: [],
            error: 'Unable to load gallery right now.',
         },
         { status: 500 }
      );
   }
}

