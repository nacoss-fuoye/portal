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

      const entries = rawEntries.map((item, idx) => ({
         id: item.id,
         entryCode: item.entry_code || `NYD-${String(idx + 1).padStart(2, '0')}`,
         concept: item.concept || '',
         toolsUsed: Array.isArray(item.tools_used) ? item.tools_used : [],
         // Served by id: storage paths contain Matric / JAMB numbers and must stay on the server
         imageUrl: `/api/designathon/gallery/image/${item.id}`,
      }));

      return NextResponse.json({
         open: true,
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

