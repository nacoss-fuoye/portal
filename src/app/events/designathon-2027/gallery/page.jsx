'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import {
   ArrowLeft,
   Award,
   Check,
   ChevronDown,
   ChevronLeft,
   ChevronRight,
   Copy,
   ExternalLink,
   Loader2,
   Lock,
   Maximize2,
   Search,
   Sparkles,
   Trophy,
   X,
} from 'lucide-react';
import { DESIGNATHON_CONFIG, JUDGING_CRITERIA } from '@/data/designathon-2027';

function AccordionPanel({ isOpen, children }) {
   const innerRef = useRef(null);
   const [height, setHeight] = useState(0);

   useEffect(() => {
      if (!innerRef.current) return;
      setHeight(isOpen ? innerRef.current.scrollHeight : 0);
   }, [isOpen, children]);

   return (
      <div
         style={{
            height: `${height}px`,
            opacity: isOpen ? 1 : 0,
            overflow: 'hidden',
            transition: 'height 300ms cubic-bezier(0.22, 1, 0.36, 1), opacity 240ms ease',
         }}
      >
         <div ref={innerRef}>{children}</div>
      </div>
   );
}

export default function DesignathonGalleryPage() {
   const [loading, setLoading] = useState(true);
   const [isOpen, setIsOpen] = useState(false);
   const [hasResults, setHasResults] = useState(false);
   const [opensAt, setOpensAt] = useState(DESIGNATHON_CONFIG.votingOpenIso);
   const [entries, setEntries] = useState([]);
   const [errorMsg, setErrorMsg] = useState('');

   const [searchQuery, setSearchQuery] = useState('');
   const [showRubric, setShowRubric] = useState(false);
   const [copiedId, setCopiedId] = useState(null);
   const [lightboxIndex, setLightboxIndex] = useState(null);
   const [now, setNow] = useState(null);
   const autoRefreshAttemptedRef = useRef(false);

   const fetchGallery = async (isMountedRef) => {
      try {
         const res = await fetch('/api/designathon/gallery', { cache: 'no-store' });
         const json = await res.json();
         if (isMountedRef && !isMountedRef.current) return;
         setIsOpen(Boolean(json.open));
         setHasResults(Boolean(json.hasResults));
         if (json.opensAt) setOpensAt(json.opensAt);
         setEntries(Array.isArray(json.entries) ? json.entries : []);
         if (json.error && !json.open) setErrorMsg(json.error);
      } catch {
         if (!isMountedRef || isMountedRef.current) {
            setErrorMsg('Unable to load the gallery right now. Please refresh.');
         }
      } finally {
         if (!isMountedRef || isMountedRef.current) {
            setLoading(false);
         }
      }
   };

   useEffect(() => {
      const mountedRef = { current: true };
      fetchGallery(mountedRef);
      return () => {
         mountedRef.current = false;
      };
   }, []);

   // Countdown clock when locked — auto-reloads gallery once countdown hits 0
   useEffect(() => {
      if (isOpen) return;
      const mountedRef = { current: true };
      const tick = () => {
         const current = new Date();
         setNow(current);
         if (
            !autoRefreshAttemptedRef.current &&
            current.getTime() >= new Date(opensAt).getTime()
         ) {
            autoRefreshAttemptedRef.current = true;
            fetchGallery(mountedRef);
         }
      };
      tick();
      const timer = setInterval(tick, 1000);
      return () => {
         mountedRef.current = false;
         clearInterval(timer);
      };
   }, [isOpen, opensAt]);

   const filteredEntries = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      if (!q) return entries;
      return entries.filter((item) => {
         const codeMatch = item.entryCode.toLowerCase().includes(q);
         const conceptMatch = item.concept.toLowerCase().includes(q);
         const toolsMatch = item.toolsUsed.some((t) => t.toLowerCase().includes(q));
         const awardMatch = String(item.result?.award || '').toLowerCase().includes(q);
         const recMatch = String(item.result?.specialRecognition || '')
            .toLowerCase()
            .includes(q);
         return codeMatch || conceptMatch || toolsMatch || awardMatch || recMatch;
      });
   }, [entries, searchQuery]);

   const topThreeEntries = useMemo(
      () =>
         entries
            .filter((item) => item.result?.rank != null && item.result.rank <= 3)
            .sort((a, b) => a.result.rank - b.result.rank),
      [entries]
   );

   const specialRecognitionEntries = useMemo(
      () => entries.filter((item) => Boolean(item.result?.specialRecognition)),
      [entries]
   );

   const openEntryInLightbox = (entryId) => {
      const idx = filteredEntries.findIndex((item) => item.id === entryId);
      if (idx >= 0) {
         setLightboxIndex(idx);
         return;
      }
      setSearchQuery('');
      const fullIdx = entries.findIndex((item) => item.id === entryId);
      if (fullIdx >= 0) setLightboxIndex(fullIdx);
   };

   // Keyboard navigation inside Lightbox
   useEffect(() => {
      if (lightboxIndex === null) return;
      const handleKey = (e) => {
         if (e.key === 'Escape') {
            setLightboxIndex(null);
         } else if (e.key === 'ArrowRight') {
            setLightboxIndex((prev) =>
               prev === null ? null : (prev + 1) % filteredEntries.length
            );
         } else if (e.key === 'ArrowLeft') {
            setLightboxIndex((prev) =>
               prev === null ? null : (prev - 1 + filteredEntries.length) % filteredEntries.length
            );
         }
      };
      document.addEventListener('keydown', handleKey);
      document.body.style.overflow = 'hidden';
      return () => {
         document.removeEventListener('keydown', handleKey);
         document.body.style.overflow = '';
      };
   }, [lightboxIndex, filteredEntries.length]);

   const countdown = useMemo(() => {
      if (!now) return null;
      const target = new Date(opensAt);
      const diffMs = Math.max(0, target.getTime() - now.getTime());
      return {
         days: Math.floor(diffMs / (1000 * 60 * 60 * 24)),
         hours: Math.floor((diffMs / (1000 * 60 * 60)) % 24),
         minutes: Math.floor((diffMs / (1000 * 60)) % 60),
         seconds: Math.floor((diffMs / 1000) % 60),
      };
   }, [now, opensAt]);

   const handleCopyCode = async (code) => {
      try {
         await navigator.clipboard.writeText(code);
         setCopiedId(code);
         setTimeout(() => setCopiedId(null), 1600);
      } catch {
         // Clipboard unavailable
      }
   };

   const activeEntry =
      lightboxIndex !== null && filteredEntries[lightboxIndex]
         ? filteredEntries[lightboxIndex]
         : null;

   return (
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 md:pt-8 pb-20">
         {/* Header */}
         <section className="rounded-3xl md:rounded-[2.5rem] bg-emerald-800 p-7 sm:p-10 md:p-12 mb-10 text-white">
            <div className="max-w-3xl space-y-4">
               <Link
                  href="/events/designathon-2027"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-200 hover:text-white transition-colors"
               >
                  <ArrowLeft size={14} />
                  <span>Back to Designathon 2027</span>
               </Link>

               <p className="text-xs sm:text-sm font-semibold tracking-widest uppercase text-emerald-200 font-nasalization">
                  NACOSS FUOYE &bull; Designathon 2027 Gallery
               </p>

               <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight leading-[1.12]">
                  {hasResults
                     ? 'Official Results & Ranked Showcase'
                     : 'Submitted Designs & Judging Showcase'}
               </h1>

               <p className="text-emerald-50/90 text-sm sm:text-base leading-relaxed font-normal max-w-2xl">
                  {hasResults ? (
                     <>
                        Official final rankings for the NACOSS FUOYE New Year Designathon 2027 — arranged from <span className="font-mono text-amber-300">#1</span> to <span className="font-mono text-amber-300">#{entries.length}</span> with full anonymized 4-judge scores (80%) and public voting results (20%).
                     </>
                  ) : (
                     <>
                        All designs are displayed anonymously with a Special Entry ID (<span className="font-mono text-amber-300">NYD-01</span>, <span className="font-mono text-amber-300">NYD-02</span>, &hellip;) for fair blind judging and public voting on the official NACOSS FUOYE WhatsApp Channel.
                     </>
                  )}
               </p>

               {isOpen && (
                  <div className="pt-2 flex flex-wrap items-center gap-3">
                     {!hasResults ? (
                        <a
                           href={DESIGNATHON_CONFIG.whatsappChannelUrl}
                           target="_blank"
                           rel="noopener noreferrer"
                           className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-white hover:bg-slate-100 text-emerald-900 font-semibold text-sm transition-all active:scale-95"
                        >
                           <span>Vote on WhatsApp Channel</span>
                           <ExternalLink size={15} />
                        </a>
                     ) : (
                        <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/15 border border-white/20 text-white text-xs sm:text-sm font-semibold">
                           <Trophy size={15} className="text-amber-300" />
                           <span>Official Results Published</span>
                        </span>
                     )}
                     <span className="text-xs sm:text-sm text-emerald-100 font-medium">
                        {entries.length} {entries.length === 1 ? 'design' : 'designs'}{' '}
                        {hasResults ? 'ranked' : 'displayed'}
                     </span>
                  </div>
               )}
            </div>
         </section>

         {/* Loading State */}
         {loading ? (
            <div className="py-24 text-center space-y-3">
               <Loader2 className="w-8 h-8 animate-spin text-primary mx-auto" />
               <p className="text-sm text-slate-500">Loading Designathon gallery...</p>
            </div>
         ) : !isOpen ? (
            /* LOCKED STATE (Before December 28, 2026) */
            <section className="max-w-2xl mx-auto text-center py-12 space-y-6">
               <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-primary flex items-center justify-center mx-auto">
                  <Lock size={26} />
               </div>

               <div className="space-y-2">
                  <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                     Gallery Opens December 28, 2026
                  </h2>
                  <p className="text-sm sm:text-base text-slate-600 font-normal leading-relaxed">
                     All submitted designs remain private while submissions are open so every participant competes fairly. Return on <span className="font-semibold text-slate-900">December 28, 2026</span> to view every entry with its Special Entry ID for judging and public voting on our WhatsApp Channel.
                  </p>
                  {errorMsg && (
                     <p className="text-xs text-rose-600 pt-1">{errorMsg}</p>
                  )}
               </div>

               {countdown && (
                  <div className="grid grid-cols-4 gap-3 max-w-sm mx-auto pt-2">
                     {[
                        { label: 'Days', value: countdown.days },
                        { label: 'Hours', value: countdown.hours },
                        { label: 'Mins', value: countdown.minutes },
                        { label: 'Secs', value: countdown.seconds },
                     ].map((unit) => (
                        <div key={unit.label} className="rounded-2xl bg-emerald-50 py-3 px-2">
                           <span className="block text-2xl font-bold text-emerald-950 tabular-nums">
                              {String(unit.value).padStart(2, '0')}
                           </span>
                           <span className="block text-[11px] font-medium uppercase tracking-wider text-emerald-700 mt-0.5">
                              {unit.label}
                           </span>
                        </div>
                     ))}
                  </div>
               )}

               <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
                  <Link
                     href="/events/designathon-2027"
                     className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-primary hover:bg-primary-hover text-white text-sm font-semibold transition-all"
                  >
                     <span>Go to Registration &amp; Submission</span>
                  </Link>
                  <a
                     href={DESIGNATHON_CONFIG.whatsappChannelUrl}
                     target="_blank"
                     rel="noopener noreferrer"
                     className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold transition-all"
                  >
                     <span>Follow WhatsApp Channel</span>
                     <ExternalLink size={14} />
                  </a>
               </div>
            </section>
         ) : (
            /* OPEN GALLERY STATE */
            <div className="space-y-10">
               {/* Official Results Summary (Top 3 + Special Recognitions) */}
               {hasResults && (
                  <section className="space-y-5">
                     {topThreeEntries.length > 0 && (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                           {topThreeEntries.map((entry) => {
                              const rank = entry.result.rank;
                              const styles =
                                 rank === 1
                                    ? 'border-amber-300 bg-gradient-to-br from-amber-50/90 to-white'
                                    : rank === 2
                                      ? 'border-slate-300 bg-gradient-to-br from-slate-50 to-white'
                                      : 'border-orange-200 bg-gradient-to-br from-orange-50/70 to-white';
                              const badgeStyles =
                                 rank === 1
                                    ? 'bg-amber-400 text-amber-950'
                                    : rank === 2
                                      ? 'bg-slate-200 text-slate-900'
                                      : 'bg-orange-200 text-orange-950';

                              return (
                                 <button
                                    key={entry.id}
                                    type="button"
                                    onClick={() => openEntryInLightbox(entry.id)}
                                    className={`text-left rounded-2xl border p-5 transition-all hover:shadow-md cursor-pointer ${styles}`}
                                 >
                                    <div className="flex items-center justify-between gap-2">
                                       <span
                                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${badgeStyles}`}
                                       >
                                          <Trophy size={13} />
                                          {entry.result.award || `Rank #${rank}`}
                                       </span>
                                       <span className="text-xl font-extrabold font-mono text-slate-900 tabular-nums">
                                          {entry.result.totalScore?.toFixed(2)}
                                       </span>
                                    </div>
                                    <p className="mt-3 text-2xl font-bold font-mono text-slate-900">
                                       {entry.entryCode}
                                    </p>
                                    <p className="mt-1 text-xs text-slate-600 tabular-nums">
                                       Judges (80%):{' '}
                                       <span className="font-semibold text-slate-900">
                                          {entry.result.judgeWeighted?.toFixed(2)}
                                       </span>{' '}
                                       &bull; Public (20%):{' '}
                                       <span className="font-semibold text-slate-900">
                                          {entry.result.publicWeighted?.toFixed(2)}
                                       </span>{' '}
                                       ({entry.result.publicVotes} votes)
                                    </p>
                                 </button>
                              );
                           })}
                        </div>
                     )}

                     {specialRecognitionEntries.length > 0 && (
                        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
                           <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-800 mb-3">
                              <Sparkles size={14} />
                              <span>Special Recognitions</span>
                           </div>
                           <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                              {specialRecognitionEntries.map((entry) => (
                                 <button
                                    key={entry.id}
                                    type="button"
                                    onClick={() => openEntryInLightbox(entry.id)}
                                    className="text-left rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 hover:border-primary/40 hover:shadow-xs transition-all cursor-pointer"
                                 >
                                    <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                                       {entry.result.specialRecognition}
                                    </p>
                                    <div className="mt-1 flex items-baseline justify-between gap-2">
                                       <span className="text-sm font-bold font-mono text-slate-900">
                                          {entry.entryCode}
                                       </span>
                                       <span className="text-xs text-slate-500 tabular-nums">
                                          Rank #{entry.result.rank} &bull;{' '}
                                          {entry.result.totalScore?.toFixed(2)}
                                       </span>
                                    </div>
                                 </button>
                              ))}
                           </div>
                        </div>
                     )}
                  </section>
               )}

               {/* Judges' Criteria Reference Accordion + Search Bar */}
               <div className="space-y-6">
                  <div className="border-t border-b border-slate-200">
                     <button
                        type="button"
                        onClick={() => setShowRubric((prev) => !prev)}
                        aria-expanded={showRubric}
                        className="w-full py-4 flex items-center justify-between gap-4 text-left cursor-pointer group"
                     >
                        <div>
                           <span className="text-sm sm:text-base font-semibold text-slate-900 group-hover:text-primary transition-colors">
                              Judging Criteria Reference (100 Points &bull; 80% Judges / 20% Public)
                           </span>
                           <p className="text-xs text-slate-500 font-normal mt-0.5">
                              Click to view the scoring scale while reviewing designs
                           </p>
                        </div>
                        <ChevronDown
                           size={18}
                           className={`shrink-0 ${showRubric ? 'text-primary' : 'text-slate-400'}`}
                           style={{
                              transform: showRubric ? 'rotate(180deg)' : 'rotate(0deg)',
                              transition: 'transform 300ms cubic-bezier(0.22, 1, 0.36, 1), color 200ms ease',
                           }}
                        />
                     </button>

                     <AccordionPanel isOpen={showRubric}>
                        <div className="pb-5 space-y-4">
                           <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                              {JUDGING_CRITERIA.map((row) => (
                                 <div
                                    key={row.criterion}
                                    className="px-4 py-3 rounded-xl bg-slate-50 flex items-center justify-between gap-3 text-sm"
                                 >
                                    <span className="text-slate-700 font-normal">{row.criterion}</span>
                                    <span className="font-semibold text-primary tabular-nums">{row.score} pts</span>
                                 </div>
                              ))}
                           </div>
                           <p className="text-xs text-slate-500">
                              Each judge scores every entry independently out of 100 using the Entry ID (e.g. <span className="font-mono text-slate-700">NYD-01</span>) and submits their scores to the organiser. Public voting takes place on the official NACOSS FUOYE WhatsApp Channel.
                           </p>
                        </div>
                     </AccordionPanel>
                  </div>

                  {/* Search Input */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                     <div className="relative max-w-sm w-full">
                        <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                           type="text"
                           value={searchQuery}
                           onChange={(e) => setSearchQuery(e.target.value)}
                           placeholder="Search by Entry ID (e.g. NYD-01) or tool..."
                           className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:border-primary focus:ring-2 focus:ring-primary/15 outline-none text-sm text-slate-900 bg-white"
                        />
                     </div>
                     <p className="text-xs sm:text-sm text-slate-500">
                        Showing <span className="font-semibold text-slate-900">{filteredEntries.length}</span> of {entries.length} entries &bull; Click any design to inspect full size
                     </p>
                  </div>
               </div>

               {/* Entries Grid */}
               {filteredEntries.length === 0 ? (
                  <div className="py-20 text-center space-y-2">
                     <p className="text-base font-semibold text-slate-800">
                        {entries.length === 0 ? 'No designs available yet' : 'No matching entries found'}
                     </p>
                     <p className="text-sm text-slate-500">
                        {entries.length === 0
                           ? 'Submitted designs will appear here automatically.'
                           : 'Try searching with a different Entry ID or clear your search.'}
                     </p>
                  </div>
               ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                     {filteredEntries.map((item, idx) => {
                        const res = item.result;
                        const rank = res?.rank;
                        const rankBadgeClass =
                           rank === 1
                              ? 'bg-amber-400 text-amber-950'
                              : rank === 2
                                ? 'bg-slate-200 text-slate-900'
                                : rank === 3
                                  ? 'bg-orange-300 text-orange-950'
                                  : 'bg-slate-900/85 text-white';

                        return (
                           <article
                              key={item.id}
                              className={`rounded-2xl bg-white border overflow-hidden flex flex-col ${
                                 rank === 1
                                    ? 'border-amber-300 ring-1 ring-amber-200'
                                    : 'border-slate-200/80'
                              }`}
                           >
                              {/* Square Image Preview (Click to open full-size Lightbox) */}
                              <button
                                 type="button"
                                 onClick={() => setLightboxIndex(idx)}
                                 className="relative aspect-square w-full bg-slate-100 overflow-hidden group cursor-pointer text-left"
                              >
                                 {item.imageUrl ? (
                                    <img
                                       src={item.imageUrl}
                                       alt={`Designathon Entry ${item.entryCode}`}
                                       loading="lazy"
                                       className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                                    />
                                 ) : (
                                    <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">
                                       Preview unavailable
                                    </div>
                                 )}

                                 {/* Top-left: Rank + Entry ID */}
                                 <span
                                    className={`absolute left-3 top-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold font-mono shadow-sm backdrop-blur-xs ${rankBadgeClass}`}
                                 >
                                    {rank != null && (
                                       <>
                                          {rank <= 3 && <Trophy size={12} />}
                                          <span>#{rank}</span>
                                          <span className="opacity-50">&bull;</span>
                                       </>
                                    )}
                                    <span>{item.entryCode}</span>
                                 </span>

                                 {(res?.award || res?.specialRecognition) && (
                                    <span className="absolute right-3 top-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-700/95 text-white text-[11px] font-semibold shadow-sm">
                                       <Award size={12} />
                                       <span>{res.award || res.specialRecognition}</span>
                                    </span>
                                 )}

                                 <span className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900/75 text-white text-xs font-medium opacity-0 group-hover:opacity-100 transition-opacity">
                                    <Maximize2 size={13} />
                                    <span>Inspect</span>
                                 </span>
                              </button>

                              {/* Compact One-Line Score Footer */}
                              {res ? (
                                 <div className="px-3.5 py-2.5 bg-white border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] sm:text-xs tabular-nums whitespace-nowrap overflow-x-auto">
                                    <div className="flex items-center gap-2 text-slate-600 min-w-0">
                                       <span
                                          title={
                                             res.judgeScores?.length
                                                ? `Judges: ${res.judgeScores.map((s, i) => `J${i + 1}:${s}`).join(', ')} (avg ${res.judgeAvg?.toFixed(2)})`
                                                : 'Judges (80%)'
                                          }
                                       >
                                          <span className="text-slate-400">J:</span>{' '}
                                          <strong className="text-slate-800">
                                             {res.judgeWeighted != null
                                                ? res.judgeWeighted.toFixed(2)
                                                : '—'}
                                          </strong>
                                          {res.judgeScores?.length > 0 && (
                                             <span className="text-[10px] text-slate-400 ml-1 font-mono">
                                                ({res.judgeScores.join('·')})
                                             </span>
                                          )}
                                       </span>
                                       <span className="text-slate-300">|</span>
                                       <span
                                          title={
                                             res.publicVotes != null
                                                ? `${res.publicVotes} public ${res.publicVotes === 1 ? 'vote' : 'votes'}`
                                                : 'Public (20%)'
                                          }
                                       >
                                          <span className="text-slate-400">P:</span>{' '}
                                          <strong className="text-slate-800">
                                             {res.publicWeighted != null
                                                ? res.publicWeighted.toFixed(2)
                                                : '—'}
                                          </strong>
                                       </span>
                                    </div>
                                    <span className="shrink-0 rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-extrabold font-mono text-emerald-900">
                                       {res.totalScore != null
                                          ? res.totalScore.toFixed(2)
                                          : '—'}
                                    </span>
                                 </div>
                              ) : (
                                 <div className="px-3.5 py-2.5 bg-white border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                                    <span className="font-mono font-bold text-slate-800">
                                       {item.entryCode}
                                    </span>
                                    <button
                                       type="button"
                                       onClick={() => handleCopyCode(item.entryCode)}
                                       className="inline-flex items-center gap-1 font-medium text-slate-500 hover:text-primary transition-colors cursor-pointer"
                                    >
                                       {copiedId === item.entryCode ? (
                                          <>
                                             <Check size={13} className="text-emerald-600" />
                                             <span className="text-emerald-600">Copied</span>
                                          </>
                                       ) : (
                                          <>
                                             <Copy size={13} />
                                             <span>Copy ID</span>
                                          </>
                                       )}
                                    </button>
                                 </div>
                              )}
                           </article>
                        );
                     })}
                  </div>
               )}

               {/* Bottom Banner */}
               <section className="border-l-2 border-primary pl-5 py-1 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                     <h3 className="text-base font-semibold text-slate-900">
                        {hasResults
                           ? 'Thank You to Every NACOSS FUOYE Designer!'
                           : 'Ready to Vote for Your Favourite Design?'}
                     </h3>
                     <p className="text-sm text-slate-600 font-normal">
                        {hasResults ? (
                           <>
                              Follow the official NACOSS FUOYE WhatsApp Channel for winner spotlights, certificates, and upcoming departmental hackathons.
                           </>
                        ) : (
                           <>
                              Note the Entry ID (e.g. <span className="font-mono text-slate-800">NYD-01</span>) and cast your vote on the official NACOSS FUOYE WhatsApp Channel.
                           </>
                        )}
                     </p>
                  </div>
                  <a
                     href={DESIGNATHON_CONFIG.whatsappChannelUrl}
                     target="_blank"
                     rel="noopener noreferrer"
                     className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline shrink-0"
                  >
                     <span>Open WhatsApp Channel</span>
                     <ExternalLink size={14} />
                  </a>
               </section>
            </div>
         )}

         {/* FULL-SCREEN LIGHTBOX MODAL */}
         {activeEntry && (
            <div
               role="dialog"
               aria-modal="true"
               aria-label={`Design entry ${activeEntry.entryCode}`}
               className="fixed inset-0 z-100 bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6"
               onClick={() => setLightboxIndex(null)}
            >
               <div
                  className="bg-white rounded-3xl max-w-5xl w-full max-h-[92vh] overflow-hidden grid grid-cols-1 lg:grid-cols-12"
                  onClick={(e) => e.stopPropagation()}
               >
                  {/* Full Image Canvas */}
                  <div className="lg:col-span-8 bg-slate-950 relative flex items-center justify-center min-h-[45vh] max-h-[60vh] lg:max-h-[92vh]">
                     {activeEntry.imageUrl ? (
                        <img
                           src={activeEntry.imageUrl}
                           alt={`Designathon Entry ${activeEntry.entryCode}`}
                           className="max-w-full max-h-full object-contain"
                        />
                     ) : (
                        <span className="text-sm text-slate-400">Image unavailable</span>
                     )}

                     {filteredEntries.length > 1 && (
                        <>
                           <button
                              type="button"
                              onClick={() =>
                                 setLightboxIndex(
                                    (lightboxIndex - 1 + filteredEntries.length) % filteredEntries.length
                                 )
                              }
                              aria-label="Previous design"
                              className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer"
                           >
                              <ChevronLeft size={20} />
                           </button>
                           <button
                              type="button"
                              onClick={() =>
                                 setLightboxIndex((lightboxIndex + 1) % filteredEntries.length)
                              }
                              aria-label="Next design"
                              className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer"
                           >
                              <ChevronRight size={20} />
                           </button>
                        </>
                     )}
                  </div>

                  {/* Entry Details Sidebar */}
                  <div className="lg:col-span-4 p-6 flex flex-col justify-between overflow-y-auto max-h-[35vh] lg:max-h-[92vh] space-y-6">
                     <div className="space-y-4">
                        <div className="flex items-center justify-between gap-2">
                           <div>
                              <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                                 {activeEntry.result?.rank != null
                                    ? `Rank #${activeEntry.result.rank} of ${entries.length}`
                                    : `Entry ${lightboxIndex + 1} of ${filteredEntries.length}`}
                              </p>
                              <h2 className="text-2xl font-bold font-mono text-slate-900">
                                 {activeEntry.entryCode}
                              </h2>
                           </div>
                           <button
                              type="button"
                              onClick={() => setLightboxIndex(null)}
                              aria-label="Close preview"
                              className="p-2 rounded-xl text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
                           >
                              <X size={20} />
                           </button>
                        </div>

                        {activeEntry.result && (
                           <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5 text-xs">
                              <div className="flex items-center justify-between gap-2">
                                 <span className="font-semibold text-slate-700">
                                    {activeEntry.result.award ||
                                       activeEntry.result.specialRecognition ||
                                       `Rank #${activeEntry.result.rank}`}
                                 </span>
                                 <span className="text-base font-extrabold font-mono text-emerald-800 tabular-nums">
                                    {activeEntry.result.totalScore?.toFixed(2)} pts
                                 </span>
                              </div>
                              {activeEntry.result.judgeScores?.length > 0 && (
                                 <div className="flex flex-wrap gap-1.5">
                                    {activeEntry.result.judgeScores.map((score, jIdx) => (
                                       <span
                                          key={`lb-j-${jIdx}`}
                                          className="rounded-md bg-white border border-slate-200 px-2 py-0.5 font-mono text-slate-700 tabular-nums"
                                       >
                                          J{jIdx + 1}: {score}
                                       </span>
                                    ))}
                                 </div>
                              )}
                              <div className="pt-2 border-t border-slate-200 space-y-1 text-slate-600 tabular-nums">
                                 <div className="flex justify-between">
                                    <span>Judges (80%)</span>
                                    <span className="font-semibold text-slate-900">
                                       {activeEntry.result.judgeWeighted?.toFixed(2)} (avg{' '}
                                       {activeEntry.result.judgeAvg?.toFixed(2)})
                                    </span>
                                 </div>
                                 <div className="flex justify-between">
                                    <span>
                                       Public (20% &bull; {activeEntry.result.publicVotes} votes)
                                    </span>
                                    <span className="font-semibold text-slate-900">
                                       {activeEntry.result.publicWeighted?.toFixed(2)}
                                    </span>
                                 </div>
                              </div>
                           </div>
                        )}

                        <div className="space-y-1.5">
                           <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                              Design Concept
                           </p>
                           <p className="text-sm text-slate-700 font-normal leading-relaxed whitespace-pre-wrap">
                              {activeEntry.concept}
                           </p>
                        </div>

                        {activeEntry.toolsUsed.length > 0 && (
                           <div className="space-y-1">
                              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                 Tools Used
                              </p>
                              <p className="text-sm text-slate-700 font-normal">
                                 {activeEntry.toolsUsed.join(', ')}
                              </p>
                           </div>
                        )}
                     </div>

                     <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center gap-2.5">
                        <button
                           type="button"
                           onClick={() => handleCopyCode(activeEntry.entryCode)}
                           className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold transition-colors cursor-pointer"
                        >
                           {copiedId === activeEntry.entryCode ? (
                              <>
                                 <Check size={14} />
                                 <span>Copied {activeEntry.entryCode}</span>
                              </>
                           ) : (
                              <>
                                 <Copy size={14} />
                                 <span>Copy Entry ID</span>
                              </>
                           )}
                        </button>
                        {activeEntry.imageUrl && (
                           <a
                              href={activeEntry.imageUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
                           >
                              <span>Full Size</span>
                              <ExternalLink size={13} />
                           </a>
                        )}
                     </div>
                  </div>
               </div>
            </div>
         )}
      </main>
   );
}

