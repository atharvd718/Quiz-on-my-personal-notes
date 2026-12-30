import React, { useState, useEffect, useRef } from 'react';
import { BookOpen, Search, Copy, Trash2, Mic } from 'lucide-react';
import { RecallKeep, SemanticTag } from '../types/quiz';
import { getStoredKeeps, deleteKeep, formatKeepsAsMarkdown, getAudioBlob, getDurableAudioUrl } from '../services/storageService';

interface KeepsVaultProps {
  onShowToast: (text: string, type: 'success' | 'error' | 'info') => void;
}

export const KeepsVault: React.FC<KeepsVaultProps> = ({
  onShowToast,
}) => {
  const [keeps, setKeeps] = useState<RecallKeep[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTag, setSelectedTag] = useState<SemanticTag | 'ALL'>('ALL');
  const [audioUrlMap, setAudioUrlMap] = useState<Record<string, string>>({});
  const objectUrlsRef = useRef<string[]>([]);
  const isMountedRef = useRef(true);

  const revokeAllAudioUrls = () => {
    objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    objectUrlsRef.current = [];
  };

  useEffect(() => {
    isMountedRef.current = true;
    loadKeeps();
    return () => {
      isMountedRef.current = false;
      revokeAllAudioUrls();
    };
  }, []);

  const loadKeeps = () => {
    const list = getStoredKeeps();
    setKeeps(list);

    revokeAllAudioUrls();
    setAudioUrlMap({});

    // Resolve durable audio blobs from IndexedDB (including legacy keeps holding stale blob: URLs)
    list.forEach(async (keep) => {
      const hasDurableUrl = Boolean(getDurableAudioUrl(keep));
      if (!hasDurableUrl && keep.audioBlobId) {
        const blob = await getAudioBlob(keep.audioBlobId);
        if (blob) {
          const url = URL.createObjectURL(blob);
          if (!isMountedRef.current) {
            URL.revokeObjectURL(url);
            return;
          }
          objectUrlsRef.current.push(url);
          setAudioUrlMap((prev) => ({ ...prev, [keep.id]: url }));
        }
      }
    });
  };

  const handleDeleteKeep = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm('Delete this keep from your vault?')) {
      deleteKeep(id);
      loadKeeps();
      onShowToast('Keep deleted from vault.', 'info');
    }
  };

  const handleCopyAll = async () => {
    const md = formatKeepsAsMarkdown(filteredKeeps);
    try {
      await navigator.clipboard.writeText(md);
      onShowToast('Copied filtered keeps as Markdown for Notion!', 'success');
    } catch (e) {
      onShowToast('Could not copy', 'error');
    }
  };

  const filteredKeeps = keeps.filter((keep) => {
    const matchesTag = selectedTag === 'ALL' || keep.tag === selectedTag;
    const matchesSearch =
      searchTerm.trim() === '' ||
      keep.transcriptText.toLowerCase().includes(searchTerm.toLowerCase()) ||
      keep.questionText.toLowerCase().includes(searchTerm.toLowerCase()) ||
      keep.deckTitle.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesTag && matchesSearch;
  });

  return (
    <div className="flex flex-col gap-6 pb-16 animate-in fade-in">
      {/* Header Banner */}
      <div className="bg-[#FAF8F5] border-2 border-[#1A1917] rounded-xl p-5 hard-shadow flex flex-col gap-3 text-[#1A1917]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-[#EBF3EA] border border-[#2D5A27] flex items-center justify-center text-[#2D5A27]">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-serif font-bold text-xl leading-tight">
                Keeps Vault
              </h2>
              <p className="text-xs font-serif text-[#5C5852] italic">
                Your spoken mental models, tricks, and active recall realization archive.
              </p>
            </div>
          </div>

          <button
            onClick={handleCopyAll}
            disabled={filteredKeeps.length === 0}
            className="px-3.5 py-2 bg-[#1A1917] text-[#FAF8F5] rounded-md text-xs font-mono font-medium hard-shadow touch-press disabled:opacity-50 flex items-center gap-1.5"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copy as Markdown</span>
          </button>
        </div>

        {/* Search & Tag Filter Bar */}
        <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-[#DCD5C7]">
          {/* Search Bar */}
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-[#5C5852]" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search keeps, concepts, or tricks..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#DCD5C7] bg-[#F2ECE1] text-xs font-mono text-[#1A1917] focus:outline-none focus:border-[#1A1917]"
            />
          </div>

          {/* Tag Filter Pills */}
          <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0">
            {(['ALL', 'TRICK', 'IMP', 'DEF', 'CONCEPT'] as const).map((tag) => (
              <button
                key={tag}
                onClick={() => setSelectedTag(tag)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-mono font-medium border transition-all ${
                  selectedTag === tag
                    ? 'bg-[#1A1917] text-[#FAF8F5] border-[#1A1917]'
                    : 'bg-[#F2ECE1] text-[#5C5852] border-[#DCD5C7] hover:border-[#1A1917]'
                }`}
              >
                {tag === 'ALL' ? 'All Tags' : `[${tag}]`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Keeps List */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between text-xs font-mono text-[#5C5852] px-1">
          <span>Showing {filteredKeeps.length} of {keeps.length} Keeps</span>
          <span>Offline IndexedDB Audio Storage</span>
        </div>

        {filteredKeeps.length === 0 ? (
          <div className="p-8 rounded-xl bg-[#FAF8F5] border border-dashed border-[#DCD5C7] text-center flex flex-col items-center gap-2 text-[#5C5852]">
            <Mic className="w-8 h-8 text-[#8E8980]" />
            <h4 className="font-serif font-bold text-base text-[#1A1917]">
              No Keeps Found
            </h4>
            <p className="text-xs font-sans max-w-sm">
              Press the <strong>V</strong> key or tap the mic button during any quiz session to store your spoken insights and mnemonics here.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredKeeps.map((keep) => {
              const audioSrc = getDurableAudioUrl(keep) || audioUrlMap[keep.id];
              return (
                <div
                  key={keep.id}
                  className="p-4 rounded-xl bg-[#FAF8F5] border border-[#DCD5C7] hard-shadow flex flex-col gap-2.5"
                >
                  {/* Top metadata */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold border ${
                          keep.tag === 'TRICK'
                            ? 'bg-[#EBF3EA] text-[#2D5A27] border-[#2D5A27]'
                            : keep.tag === 'IMP'
                            ? 'bg-[#F8EBE8] text-[#C84B31] border-[#C84B31]'
                            : 'bg-[#E9F1F7] text-[#1D5C8A] border-[#1D5C8A]'
                        }`}
                      >
                        [{keep.tag}]
                      </span>
                      <span className="font-mono text-xs font-bold text-[#1A1917]">
                        {keep.deckTitle}
                      </span>
                      <span className="text-[10px] font-mono text-[#8E8980]">
                        {new Date(keep.timestamp).toLocaleDateString()}
                      </span>
                    </div>

                    <button
                      onClick={(e) => handleDeleteKeep(keep.id, e)}
                      title="Delete keep"
                      aria-label="Delete keep"
                      className="p-1 text-[#8E8980] hover:text-[#C84B31] rounded touch-press"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Question reference */}
                  <p className="text-xs font-serif text-[#5C5852] italic border-l-2 border-[#DCD5C7] pl-2.5">
                    "Q{keep.questionId}: {keep.questionText}"
                  </p>

                  {/* Spoken Keep Card */}
                  <div className="p-3 rounded-lg bg-[#F2ECE1] border border-[#DCD5C7] text-xs font-sans text-[#1A1917] leading-relaxed">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[#2D5A27] font-bold block mb-1">
                      {keep.phase === 'during_pause'
                        ? 'Pre-Answer Recall (Spoken Aloud)'
                        : 'Post-Answer Synthesis'}
                      {keep.recallPauseSeconds && ` · ${keep.recallPauseSeconds}s Pause`}
                    </span>
                    <p className="font-medium">{keep.transcriptText}</p>
                  </div>

                  {/* Audio Player */}
                  {audioSrc && (
                    <div className="pt-1">
                      <audio src={audioSrc} controls className="w-full h-8" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
