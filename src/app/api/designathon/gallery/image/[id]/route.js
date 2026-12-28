import { NextResponse } from 'next/server';
import { createAdminClient } from '@/utils/supabase/admin';
import { DESIGNATHON_CONFIG } from '@/data/designathon-2027';

export const dynamic = 'force-dynamic';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function fail(status, error) {
   return NextResponse.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } });
}

/**
 * Public image for one gallery entry, looked up by entry id.
 *
 * The bucket stays private and the storage path is never sent to the browser,
 * because paths contain the participant's Matric / JAMB number.
 */
export async function GET(request, { params }) {
   const { id } = await params;

   if (!UUID_REGEX.test(id) || Date.now() < new Date(DESIGNATHON_CONFIG.votingOpenIso).getTime()) {
      return fail(404, 'Image not found.');
   }

   const supabase = createAdminClient();
   if (!supabase) {
      console.error('Designathon gallery image: SUPABASE_SERVICE_ROLE_KEY is required.');
      return fail(500, 'Image is unavailable right now.');
   }

   try {
      const { data: submission, error } = await supabase
         .from('designathon_submissions')
         .select('file_path, status')
         .eq('id', id)
         .maybeSingle();

      if (error) throw error;
      if (!submission?.file_path || submission.status === 'rejected') {
         return fail(404, 'Image not found.');
      }

      const { data: signed, error: signError } = await supabase.storage
         .from('designathon-submissions')
         .createSignedUrl(submission.file_path, 60);

      if (signError) throw signError;

      const upstream = await fetch(signed.signedUrl, { cache: 'no-store', signal: request.signal });
      const contentType = upstream.headers.get('content-type')?.split(';')[0];

      if (!upstream.ok || !DESIGNATHON_CONFIG.acceptedMimeTypes.includes(contentType)) {
         throw new Error(`Unexpected storage response: ${upstream.status} ${contentType}`);
      }

      // Stream the file: designs can be 20 MB, too large for a buffered response on Vercel
      return new Response(upstream.body, {
         headers: {
            'Content-Type': contentType,
            'Cache-Control': 'public, max-age=3600, s-maxage=3600',
         },
      });
   } catch (err) {
      console.error('Designathon gallery image error:', err?.message);
      return fail(502, 'Image is unavailable right now.');
   }
}
