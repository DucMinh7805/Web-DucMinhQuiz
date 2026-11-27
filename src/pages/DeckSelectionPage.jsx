import { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronLeft, Clock,
  Sparkles, X, CheckCircle2, Lock, Flag, Layers, Search
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate, useParams, useOutletContext } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getDirectImageUrl } from '../utils/imageHelper';
import usePageTitle from '../hooks/usePageTitle';

import Breadcrumb from '../components/Common/Breadcrumb';
import UnlockSubjectModal from '../components/Modals/UnlockSubjectModal';
import ReportIssueModal from '../components/Quiz/ReportIssueModal';
import { equalPercentages, rebalancePercentages } from '../utils/quizWeights';
import { listSavedAttempts } from '../utils/quizAttemptCache';

export default function DeckSelectionPage() {
  usePageTitle('Chọn bộ đề');
  const { id } = useParams();
  const navigate = useNavigate();
  const manifest = useOutletContext();
  const { user, isSubjectUnlocked } = useAuth();

  const normalizeKey = str => String(str || '')
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d").replace(/Đ/g, "D")
    .toLowerCase().replace(/[^a-z0-9]/g, '');

  const subject = useMemo(() => {
    if (!manifest?.subjects || !id) return null;
    const targetKey = normalizeKey(id);
    return manifest.subjects.find(s => 
      s.id === id || 
      normalizeKey(s.id) === targetKey ||
      normalizeKey(s.name) === targetKey
    );
  }, [manifest, id]);
  
  const [activeTag, setActiveTag] = useState('all');
  const [selectedDeckForModal, setSelectedDeckForModal] = useState(null);
  const [resumeChoice, setResumeChoice] = useState(null);
  const [isUnlockModalOpen, setIsUnlockModalOpen] = useState(false);
  const [reportDeck, setReportDeck] = useState(null);
  const [selectedPaths, setSelectedPaths] = useState([]);
  const [modalTab, setModalTab] = useState('settings');
  const [draftPaths, setDraftPaths] = useState([]);
  const [deckSearch, setDeckSearch] = useState('');
  const [customWeights, setCustomWeights] = useState(null);
  const [draftCustomRatio, setDraftCustomRatio] = useState(false);
  const [draftWeights, setDraftWeights] = useState({});
  const [editedWeightPaths, setEditedWeightPaths] = useState([]);
  const setDraftSelection = paths => {
    setDraftPaths(paths);
    setDraftWeights(equalPercentages(paths));
    setEditedWeightPaths([]);
  };
  const updateDraftWeight = (path, value) => {
    const balanced = rebalancePercentages(draftPaths, draftWeights, editedWeightPaths, path, value);
    setDraftWeights(balanced.weights);
    setEditedWeightPaths(balanced.editedPaths);
  };
  const draftRatioTotal = draftPaths.reduce((sum, path) => sum + (Number(draftWeights[path]) || 0), 0);
  const validDraftRatio = !draftCustomRatio || (Math.abs(draftRatioTotal - 100) < 0.000001 && draftPaths.every(path => Number.isFinite(Number(draftWeights[path])) && Number(draftWeights[path]) >= 0 && Number(draftWeights[path]) <= 100));
  useEffect(() => {
    setSelectedPaths([]);
    setSelectedDeckForModal(null);
    setResumeChoice(null);
    setActiveTag('all');
  }, [id]);
  const [sessionConfig, setSessionConfig] = useState({
    mode: 'tutor',
    shuffle: true,
    limit: 'full'
  });

  const isUnlocked = useMemo(() => {
    if (!isSubjectUnlocked) return true;
    return isSubjectUnlocked(subject?.id, subject?.price);
  }, [isSubjectUnlocked, subject]);

  const decks = useMemo(
    () => (Array.isArray(subject?.decks) ? subject.decks : []),
    [subject]
  );
  const savedAttempts = useMemo(() => listSavedAttempts({
    userKey: user?.phone || user?.id || 'guest', subjectId: subject?.id
  }), [user?.phone, user?.id, subject?.id]);
  const openSetup = deck => {
    setSelectedDeckForModal(deck);
    setSelectedPaths([deck.path]);
    setCustomWeights(null);
    setModalTab('settings');
    setSessionConfig({ mode: 'tutor', shuffle: true, limit: 'full' });
  };
  const pickerDecks = selectedDeckForModal
    ? [selectedDeckForModal, ...decks.filter(deck => deck.path && deck.path !== selectedDeckForModal.path)]
      .filter(deck => normalizeKey(deck.title || deck.name || '').includes(normalizeKey(deckSearch)))
    : [];

  useEffect(() => {
    if (!selectedDeckForModal) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const closeOnEscape = event => { if (event.key === 'Escape') setSelectedDeckForModal(null); };
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [selectedDeckForModal]);

  useEffect(() => {
    if (!resumeChoice) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const closeOnEscape = event => { if (event.key === 'Escape') setResumeChoice(null); };
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [resumeChoice]);

  // 1. Trích xuất tất cả các Tag từ cột F (tab Upde)
  const { availableTags, totalQuestions } = useMemo(() => {
    if (!subject) return { availableTags: [], totalQuestions: 0 };
    
    const tagSet = new Set();
    let qCount = 0;

    decks.forEach(deck => {
      qCount += deck?.questionCount || 0;
      
      // A. Đọc từ mảng deck.tags (Cột F tab Upde)
      if (Array.isArray(deck?.tags)) {
        deck.tags.forEach(t => {
          const str = String(t || '').trim();
          if (str && !/^đề\s*\d+/i.test(str) && !/^de\s*\d+/i.test(str)) {
            tagSet.add(str);
          }
        });
      }
      
      // B. Đọc từ chuỗi deck.tag hoặc deck.tags (Cột F tab Upde)
      const rawTag = typeof deck?.tag === 'string' ? deck.tag : (typeof deck?.tags === 'string' ? deck.tags : '');
      if (rawTag && rawTag.trim()) {
        rawTag.split(/[,;|]/).forEach(t => {
          const str = t.trim();
          if (str && !/^đề\s*\d+/i.test(str) && !/^de\s*\d+/i.test(str)) {
            tagSet.add(str);
          }
        });
      }
    });

    const parsedTags = tagSet.size > 0 ? [
      { id: 'all', label: 'Tất cả' },
      ...Array.from(tagSet).map(t => ({ id: t, label: t }))
    ] : [];

    return { 
      availableTags: parsedTags,
      totalQuestions: qCount || subject.totalQuestions || subject.questionsCount || 0
    };
  }, [subject, decks]);

  if (!subject) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh]">
        <p className="text-slate-500 font-medium">Không tìm thấy môn học.</p>
        <button onClick={() => navigate('/')} className="mt-4 text-teal-600 font-bold hover:underline">Về trang chủ</button>
      </div>
    );
  }

  // 2. Lọc danh sách đề theo Tag được chọn
  const filteredDecks = decks.filter(d => {
    if (activeTag === 'all') return true;
    
    // Khớp từ mảng tags
    if (Array.isArray(d.tags) && d.tags.some(t => String(t).trim().toLowerCase() === activeTag.toLowerCase())) {
      return true;
    }
    // Khớp từ chuỗi tag
    if (typeof d.tag === 'string' && d.tag.toLowerCase().includes(activeTag.toLowerCase())) {
      return true;
    }
    if (typeof d.tags === 'string' && d.tags.toLowerCase().includes(activeTag.toLowerCase())) {
      return true;
    }
    // Khớp từ tên đề
    return String(d.title || d.name || '').toLowerCase().includes(activeTag.toLowerCase());
  });

  const hasPrice = Boolean(subject?.price && subject.price !== 0 && subject.price !== '0' && Number(subject.price) > 0);

  return (
    <div className="min-h-full w-full space-y-5 px-4 py-5 sm:px-8 sm:py-7 lg:px-12">
      <Breadcrumb items={[
        { label: subject.categoryName || 'Danh mục', to: subject.categoryId ? `/category/${subject.categoryId}` : undefined },
        { label: subject.name || 'Chọn bộ đề' }
      ]} />
      {/* Header Môn Học */}
      <div className="relative overflow-hidden rounded-[28px] border border-teal-100 bg-[#f1faf8] px-5 py-4 dark:border-teal-500/15 dark:bg-[#102522] sm:px-7 sm:py-5">
        <div className="relative z-10">
          <button 
            onClick={() => navigate(subject.categoryId ? `/category/${subject.categoryId}` : '/')} 
            className="group mb-1 inline-flex min-h-10 items-center gap-1 text-sm font-medium text-teal-800 transition-colors hover:text-teal-600 dark:text-teal-200 dark:hover:text-teal-100"
            title={`Trở về ${subject.categoryName || 'Danh mục'}`}
          >
            <ChevronLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
            <span>Quay lại</span>
          </button>
          
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="mb-3 flex items-center gap-3 sm:gap-4"
          >
            {subject.icon && (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-teal-200 bg-white/70 sm:h-14 sm:w-14">
                <img 
                  src={getDirectImageUrl(subject.icon)} 
                  alt={subject.name} 
                  loading="lazy"
                  className="w-full h-full object-cover rounded-xl sm:rounded-2xl" 
                  onError={(e) => { e.currentTarget.style.display = 'none'; }}
                />
              </div>
            )}
            <div>
              <h1 className="mb-1 text-[1.4rem] font-semibold leading-tight tracking-tight text-slate-900 dark:text-white sm:text-[1.8rem]">
                <span className="inline-block py-0.5 leading-normal">
                  {subject.name}
                </span>
              </h1>
              {subject.description && (
                <p className="mb-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
                  {subject.description}
                </p>
              )}
            </div>
          </motion.div>
          
          <div className="flex flex-wrap items-center gap-x-2 gap-y-3 text-sm text-slate-600 dark:text-slate-300">
            {decks.length > 0 ? (
              <>
                <span>{decks.length} bộ đề</span>
                <span aria-hidden="true" className="text-teal-400">·</span>
                <span>{totalQuestions} câu hỏi</span>
              </>
            ) : (
              <div className="flex items-center bg-amber-500/10 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 px-3.5 py-1.5 rounded-xl font-bold">
                <Clock className="w-4 h-4 mr-1.5 text-amber-500" />
                Đề thi đang cập nhật
              </div>
            )}

            {/* Trạng thái Mở khóa PRO & Đếm ngược ngày còn lại */}
            {hasPrice && isUnlocked && (
              <div className="flex items-center bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30 px-3 py-1.5 rounded-xl font-bold text-xs sm:text-sm">
                <CheckCircle2 className="w-4 h-4 mr-1.5 text-emerald-600 dark:text-emerald-400" />
                <span>
                  Đã mở khóa PRO {user?.subjectExpirations?.[`subject:${subject.id}`] ? `• Còn ${Math.max(0, Math.ceil((new Date(user.subjectExpirations[`subject:${subject.id}`]).getTime() - Date.now()) / (24 * 60 * 60 * 1000)))} ngày` : ''}
                </span>
              </div>
            )}

            {hasPrice && !isUnlocked && (
              <button
                type="button"
                onClick={() => setIsUnlockModalOpen(true)}
                className="flex items-center bg-amber-500 hover:bg-amber-600 text-white px-3.5 py-1.5 rounded-xl font-black shadow-sm transition-colors text-xs sm:text-sm"
              >
                <Sparkles className="w-4 h-4 mr-1.5" />
                <span>Mở khóa PRO ({typeof subject.price === 'number' ? `${subject.price.toLocaleString('vi-VN')} đ` : subject.price})</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white sm:text-xl">Bộ đề của môn</h2>
          <p className="mt-1 text-sm leading-5 text-slate-500 dark:text-slate-400">Chọn đề để làm bài. Có thể gộp thêm ở bước chuẩn bị.</p>
        </div>
      </div>

      {/* Bộ Lọc Theo Tag (Cột F tab Upde) */}
      {availableTags.length > 1 && (
        <div className="space-y-2.5">
          <div className="flex items-center space-x-2">
            <Sparkles className="w-3.5 h-3.5 text-teal-500" />
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Lọc theo chủ đề
            </h3>
          </div>

          <div className="flex flex-wrap gap-2">
            {availableTags.map(tag => (
              <button
                key={tag.id}
                onClick={() => setActiveTag(tag.id)}
                className={`px-3.5 py-1.5 rounded-2xl text-xs font-extrabold transition-all ${
                  activeTag === tag.id 
                  ? 'bg-teal-700 text-white'
                  : 'bg-white dark:bg-[#0c1222]/80 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-white/10'
                }`}
              >
                {tag.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Danh sách Bộ đề (Row View Gọn Gàng kèm STT hoặc Thông báo Đang cập nhật) */}
      {filteredDecks.length === 0 ? (
        <div className="rounded-[24px] border border-slate-200 bg-white p-7 text-center dark:border-white/10 dark:bg-[#0c1222] sm:p-10">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">{decks.length ? 'Chưa có đề phù hợp với bộ lọc này.' : 'Đề thi đang cập nhật.'}</p>
          {decks.length > 0 && <button type="button" onClick={() => setActiveTag('all')} className="mt-3 min-h-11 text-sm font-semibold text-teal-700 hover:underline dark:text-teal-300">Xem tất cả đề</button>}
        </div>
      ) : (
        <div className="overflow-hidden rounded-[24px] border border-slate-200 bg-white dark:border-white/10 dark:bg-[#0c1222]">
          <AnimatePresence key={subject.id}>
          {filteredDecks.map((deck, index) => {
            const deckId = deck.path ? deck.path.split('/')[1] : null;
            const progress = (user?.progress && user.progress[id] && deckId && user.progress[id][deckId]) 
                              ? user.progress[id][deckId] 
                              : null;
            
            let progressPercent = 0;
            if (progress && progress.total > 0) {
              progressPercent = Math.round((progress.score / progress.total) * 100);
            }

            // Hiển thị nguyên bản 100% Tên Đề từ Cột B tab UpDe
            const deckTitle = deck.title || deck.name || `Đề ${index + 1}`;
            const savedAttempt = savedAttempts.find(attempt => attempt.paths[0] === deck.path);

            return (
              <motion.div
                layout
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.3, delay: Math.min(index, 6) * 0.04 }}
                key={deck.path || deck.id || index}
                className="group relative flex flex-col justify-between gap-3 border-b border-slate-100 px-4 py-4 transition-colors last:border-b-0 hover:bg-teal-50/40 dark:border-white/10 dark:hover:bg-white/[0.03] sm:flex-row sm:items-center sm:gap-5 sm:px-6 sm:py-5"
              >
                <button type="button" onClick={() => setReportDeck(deck)} className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full text-amber-700 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-white/10" title="Báo lỗi bộ đề" aria-label={`Báo lỗi bộ đề ${deckTitle}`}><Flag className="h-4 w-4" /></button>
                <div className="flex items-start sm:items-center space-x-3.5 flex-1 min-w-0">
                  {/* Khung Số Thứ Tự (STT) */}
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-50 text-xs font-semibold text-teal-800 dark:bg-teal-500/10 dark:text-teal-300 sm:h-10 sm:w-10 sm:text-sm">
                    {String(index + 1).padStart(2, '0')}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="mb-1 flex flex-wrap items-center gap-2 pr-10">
                      <h3 className="text-base font-semibold leading-snug text-slate-900 transition-colors group-hover:text-teal-700 dark:text-white dark:group-hover:text-teal-400 sm:text-[17px]">
                        {deckTitle}
                      </h3>

                      {/* Hiển thị các tag nhỏ của đề */}
                      {Array.isArray(deck.tags) && deck.tags.map((tag, idx) => (
                        <span 
                          key={idx} 
                          className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-teal-500/10 text-teal-700 dark:text-teal-300 border border-teal-500/20 shrink-0"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>

                    <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 font-medium">
                      <span>{deck.questionCount || 0} câu hỏi</span>
                      <span className="w-1 h-1 rounded-full bg-slate-300 dark:bg-slate-700"></span>
                      <span>Dự kiến {Math.round((deck.questionCount || 0) * 1.5)} phút</span>
                    </div>

                    {/* Thanh tiến độ làm bài */}
                    {progress && (
                      <div className="mt-3 max-w-xs">
                        <div className="flex justify-between text-[11px] font-bold mb-1">
                          <span className={progressPercent >= 80 ? 'text-emerald-600 dark:text-emerald-400' : progressPercent >= 50 ? 'text-amber-600 dark:text-amber-400' : 'text-teal-600 dark:text-teal-400'}>
                            Đã làm {progressPercent}% ({progress.score}/{progress.total} câu)
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div 
                            className={`h-full rounded-full transition-all duration-700 ${progressPercent >= 80 ? 'bg-emerald-500' : progressPercent >= 50 ? 'bg-amber-500' : 'bg-teal-500'}`}
                            style={{ width: `${progressPercent}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
                
                {/* Nút Vào Làm Bài: Tinh gọn, basic */}
                <div className="flex w-full shrink-0 flex-col items-stretch gap-2 pl-[3.4rem] min-[400px]:flex-row sm:w-auto sm:items-center sm:pl-0 sm:pr-10">
                  {deck.path ? (
                    <button 
                      type="button"
                      onClick={() => {
                        if (!isUnlocked) {
                          setIsUnlockModalOpen(true);
                          return;
                        }
                        if (savedAttempt) setResumeChoice({ deck, attempt: savedAttempt });
                        else openSetup(deck);
                      }}
                      className={`min-h-11 min-w-0 flex-1 whitespace-nowrap px-3 py-2.5 sm:flex-none sm:px-6 rounded-xl font-semibold text-sm shadow-sm transition-colors cursor-pointer text-center flex items-center justify-center ${
                        !isUnlocked
                          ? 'bg-amber-600 text-white hover:bg-amber-700 shadow-amber-500/20'
                          : 'bg-teal-700 text-white hover:bg-teal-800 shadow-teal-700/15'
                      }`}
                    >
                      {!isUnlocked && <Lock className="w-3.5 h-3.5 mr-1" />}
                      <span>{!isUnlocked ? 'Mở khóa PRO' : 'Làm bài'}</span>
                    </button>
                  ) : (
                    <button disabled className="w-full sm:w-auto px-6 py-2.5 bg-slate-100 dark:bg-slate-800 text-slate-400 rounded-2xl font-bold text-xs cursor-not-allowed">
                      Sắp mở
                    </button>
                  )}
                </div>
              </motion.div>
            );
          })}
          </AnimatePresence>
        </div>
      )}

      <ReportIssueModal open={Boolean(reportDeck)} onClose={() => setReportDeck(null)} deckPath={reportDeck?.path} />

      {resumeChoice && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm" onClick={() => setResumeChoice(null)}>
          <div role="dialog" aria-modal="true" aria-labelledby="resume-choice-title" className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl dark:bg-[#0c1222] sm:p-6" onClick={event => event.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 id="resume-choice-title" className="text-lg font-semibold text-slate-900 dark:text-white">Tiếp tục bài dở?</h2>
                <p className="mt-2 break-words text-sm leading-relaxed text-slate-600 dark:text-slate-300">{resumeChoice.deck.title || resumeChoice.deck.name}</p>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Đã lưu ở câu {Math.min(resumeChoice.attempt.currentIndex + 1, resumeChoice.attempt.totalQuestions)}/{resumeChoice.attempt.totalQuestions}</p>
              </div>
              <button type="button" aria-label="Đóng lựa chọn làm bài" onClick={() => setResumeChoice(null)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10"><X className="h-5 w-5" /></button>
            </div>
            <div className="mt-6 flex flex-col gap-2 sm:flex-row-reverse">
              <button type="button" onClick={() => { const url = resumeChoice.attempt.url; setResumeChoice(null); navigate(url); }} className="min-h-12 flex-1 rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white hover:bg-teal-800">Tiếp tục</button>
              <button type="button" onClick={() => { const deck = resumeChoice.deck; setResumeChoice(null); openSetup(deck); }} className="min-h-12 flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-white dark:hover:bg-white/5">Làm bài mới</button>
            </div>
          </div>
        </div>, document.body
      )}

      {/* ========================================================================= */}
      {/* 4. MODAL THIẾT LẬP BUỔI THI (UI/UX PRO MAX - RỘNG RÃI & CÔNG TẮC SWITCH) */}
      {/* ========================================================================= */}
      {selectedDeckForModal && createPortal(
        <div 
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-200"
          onClick={() => setSelectedDeckForModal(null)}
        >
          <div 
            role="dialog"
            aria-modal="true"
            aria-labelledby="quiz-session-title"
            className={`flex w-full max-w-3xl max-h-[calc(100dvh-1rem)] flex-col gap-4 overflow-hidden rounded-2xl border border-slate-200/80 bg-white/95 p-4 shadow-2xl backdrop-blur-2xl dark:border-white/10 dark:bg-[#0c1222]/95 sm:max-h-[calc(100dvh-2rem)] sm:rounded-3xl sm:p-6 ${modalTab === 'decks' && pickerDecks.length > 6 ? 'h-[min(52rem,calc(100dvh-1rem))] sm:h-[min(52rem,calc(100dvh-2rem))]' : ''}`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-white/10">
              <div className="min-w-0 pr-4">
                <h3 id="quiz-session-title" className="text-lg sm:text-xl font-semibold text-slate-900 dark:text-white break-words">
                  {modalTab === 'decks' ? 'Chọn đề để gộp' : selectedPaths.length > 1 ? 'Test tổng hợp' : selectedDeckForModal.title || selectedDeckForModal.name || selectedDeckForModal.id}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Đóng cấu hình làm bài"
                onClick={() => setSelectedDeckForModal(null)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 transition-colors hover:bg-slate-200 hover:text-slate-800 dark:bg-white/5 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalTab === 'decks' ? (
              <div className="flex min-h-0 flex-1 flex-col gap-3">
                <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain pr-1">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
                  <input type="search" aria-label="Tìm đề để gộp" placeholder="Tìm tên đề..." value={deckSearch} onChange={event => setDeckSearch(event.target.value)} className="min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3 text-base text-slate-900 outline-none focus:border-teal-500 dark:border-white/10 dark:bg-white/5 dark:text-white sm:text-[15px]" />
                </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button type="button" onClick={() => setDraftSelection(decks.filter(deck => deck.path).map(deck => deck.path).slice(0, 200))} className="min-h-11 rounded-lg bg-teal-50 px-3 py-2 text-[15px] font-bold text-teal-700 dark:bg-teal-500/10 dark:text-teal-300">Gộp tất cả</button>
                    <button type="button" onClick={() => setDraftSelection([selectedDeckForModal.path])} className="min-h-11 rounded-lg px-3 py-2 text-[15px] font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5">Bỏ chọn thêm</button>
                  </div>
                  <div className="flex flex-wrap justify-between gap-2 text-[15px] font-semibold text-slate-600 dark:text-slate-300" aria-live="polite">
                    <span>Đã chọn {draftPaths.length} đề</span>
                </div>
                  <div className="space-y-2 text-[15px] leading-6 text-slate-600 dark:text-slate-300">
                    <label className="flex min-h-11 cursor-pointer items-center gap-3 font-semibold"><input type="checkbox" checked={draftCustomRatio} onChange={event => { setDraftCustomRatio(event.target.checked); setEditedWeightPaths([]); }} className="quiz-round-checkbox shrink-0" />Tùy chỉnh tỉ lệ % theo đề</label>
                    {draftCustomRatio && <p className="text-[13px] text-teal-700 dark:text-teal-300" aria-live="polite">Đổi một tỉ lệ, các đề còn lại tự bù đủ 100%.</p>}
                  </div>
                <div className="space-y-2">
                  {pickerDecks.map(deck => {
                    const isPrimary = deck.path === selectedDeckForModal.path;
                    const checked = draftPaths.includes(deck.path);
                    return (
                      <div key={deck.path} className={`flex flex-col gap-2 rounded-xl border p-3 transition-colors sm:flex-row sm:items-center sm:gap-3 ${checked ? 'border-teal-200 bg-teal-50/70 dark:border-teal-500/30 dark:bg-teal-500/10' : 'border-slate-200/70 hover:bg-slate-50 dark:border-white/10 dark:hover:bg-white/5'}`}>
                        <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                        <input type="checkbox" aria-label={`Gộp ${deck.title || deck.name}`} checked={checked} disabled={isPrimary || (!checked && draftPaths.length >= 200)} onChange={event => {
                          const isChecked = event.target.checked;
                          setDraftSelection(isChecked ? [...new Set([...draftPaths, deck.path])] : draftPaths.filter(path => path !== deck.path));
                        }} className="quiz-round-checkbox shrink-0" />
                        <span className="min-w-0 flex-1">
                          <span className="block break-words text-[15px] font-semibold leading-6 text-slate-800 dark:text-slate-100 sm:text-[15px]">{deck.title || deck.name}</span>
                          {isPrimary && <span className="mt-1 block text-[13px] text-slate-500 dark:text-slate-400">Đề đang mở</span>}
                        </span>
                        </label>
                        {checked && draftCustomRatio && <span className="flex shrink-0 items-center gap-2 self-end text-[15px] text-slate-600 dark:text-slate-300 sm:self-auto"><span className="sm:hidden">Tỉ lệ</span><input type="number" inputMode="decimal" min="0" max="100" step="0.01" aria-label={`Tỉ lệ ${deck.title || deck.name}`} value={draftWeights[deck.path] ?? 0} onChange={event => updateDraftWeight(deck.path, event.target.value)} className="min-h-11 w-20 rounded-lg border border-slate-200 bg-white p-2 text-right text-base text-slate-900 outline-none focus:border-teal-500 dark:border-white/10 dark:bg-slate-900 dark:text-white" />%</span>}
                      </div>
                    );
                  })}
                  {pickerDecks.length === 0 && <p className="py-8 text-center text-[15px] text-slate-500">Không tìm thấy đề phù hợp.</p>}
                </div>
                </div>
                <div className="flex shrink-0 gap-2 border-t border-slate-200 pt-3 dark:border-white/10 sm:gap-3">
                  <button type="button" onClick={() => setModalTab('settings')} className="rounded-xl bg-slate-100 px-4 py-3 text-[15px] font-bold text-slate-600 dark:bg-white/5 dark:text-slate-300">Quay lại</button>
                    <button type="button" disabled={!validDraftRatio} onClick={() => { setSelectedPaths(draftPaths); setCustomWeights(draftCustomRatio ? Object.fromEntries(draftPaths.map(path => [path, Number(draftWeights[path])])) : null); setModalTab('settings'); }} className="min-h-11 min-w-0 flex-1 rounded-xl bg-teal-600 px-3 py-3 text-[15px] font-bold text-white hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-40 sm:px-4">{draftPaths.length > 1 ? 'Gộp ngẫu nhiên' : 'Áp dụng'}</button>
                </div>
              </div>
            ) : (
            <>
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain pr-1">
            {decks.filter(deck => deck.path).length > 1 && (
              <button type="button" onClick={() => { setDraftPaths([...selectedPaths]); setDraftCustomRatio(Boolean(customWeights)); setDraftWeights(customWeights || equalPercentages(selectedPaths)); setDeckSearch(''); setModalTab('decks'); }} className="flex w-full items-center gap-3 rounded-2xl border border-slate-200/70 px-4 py-3 text-left transition-colors hover:border-teal-300 hover:bg-teal-50/50 dark:border-white/10 dark:hover:bg-teal-500/5">
                <Layers className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
                <span className="flex-1 text-[15px] font-semibold text-slate-700 dark:text-slate-200">{selectedPaths.length > 1 ? `Đã chọn ${selectedPaths.length} đề` : 'Gộp thêm đề'}</span>
                <span className="text-[13px] font-bold text-teal-700 dark:text-teal-400">{selectedPaths.length > 1 ? 'Chỉnh sửa' : 'Chọn đề'}</span>
              </button>
            )}
            {/* 3 Công Tắc Chuyển Đổi (Toggle Switch Layout - Kích Thước Bằng Nhau Tuyệt Đối) */}
            <div className="space-y-1">
              
              {/* Công tắc 1: Chế độ làm bài (Luyện tập ⟷ Thi thử) */}
              <div className="flex flex-col gap-3 border-b border-slate-200/70 py-4 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h4 className="text-[15px] font-semibold text-slate-900 dark:text-white">Chế độ</h4>
                  <p className="text-[15px] leading-6 text-slate-600 dark:text-slate-300 mt-0.5">
                    {sessionConfig.mode === 'tutor' 
                      ? 'Tự học: Xem đáp án & giải thích sau từng câu' 
                      : 'Thi thử: Tính giờ (1.5 phút/câu), xem điểm khi nộp bài'}
                  </p>
                </div>

                {/* Capsule Switch (Chuẩn kích thước w-60 h-11) */}
                <div className="inline-flex p-1 w-full sm:w-60 h-11 rounded-2xl bg-slate-200/70 dark:bg-black/30 border border-slate-300/40 dark:border-white/10 shrink-0 self-start sm:self-auto items-center">
                  <button
                    type="button"
                    onClick={() => setSessionConfig(prev => ({ ...prev, mode: 'tutor' }))}
                    className={`w-1/2 h-full flex items-center justify-center rounded-xl text-[15px] font-semibold transition-all ${
                      sessionConfig.mode === 'tutor'
                        ? 'bg-white dark:bg-teal-500 text-teal-700 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Luyện tập
                  </button>
                  <button
                    type="button"
                    onClick={() => setSessionConfig(prev => ({ ...prev, mode: 'exam' }))}
                    className={`w-1/2 h-full flex items-center justify-center rounded-xl text-[15px] font-semibold transition-all ${
                      sessionConfig.mode === 'exam'
                        ? 'bg-white dark:bg-teal-500 text-teal-700 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Thi thử
                  </button>
                </div>
              </div>

              {/* Công tắc 2: Đảo câu hỏi (Thứ tự gốc ⟷ Đảo câu hỏi) */}
              <div className="flex flex-col gap-3 border-b border-slate-200/70 py-4 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h4 className="text-[15px] font-semibold text-slate-900 dark:text-white">Thứ tự câu hỏi</h4>
                  <p className="text-[15px] leading-6 text-slate-600 dark:text-slate-300 mt-0.5">
                    {sessionConfig.shuffle ? 'Đang bật đảo ngẫu nhiên câu hỏi' : 'Giữ nguyên theo thứ tự ban đầu của đề'}
                  </p>
                </div>

                {/* Capsule Switch (Chuẩn kích thước w-60 h-11) */}
                <div className="inline-flex p-1 w-full sm:w-60 h-11 rounded-2xl bg-slate-200/70 dark:bg-black/30 border border-slate-300/40 dark:border-white/10 shrink-0 self-start sm:self-auto items-center">
                  <button
                    type="button"
                    onClick={() => setSessionConfig(prev => ({ ...prev, shuffle: false }))}
                    className={`w-1/2 h-full flex items-center justify-center rounded-xl text-[15px] font-semibold transition-all ${
                      !sessionConfig.shuffle
                        ? 'bg-white dark:bg-teal-500 text-teal-700 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Thứ tự gốc
                  </button>
                  <button
                    type="button"
                    onClick={() => setSessionConfig(prev => ({ ...prev, shuffle: true }))}
                    className={`w-1/2 h-full flex items-center justify-center rounded-xl text-[15px] font-semibold transition-all ${
                      sessionConfig.shuffle
                        ? 'bg-white dark:bg-teal-500 text-teal-700 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Đảo câu hỏi
                  </button>
                </div>
              </div>

              {/* Công tắc 3: Số lượng câu hỏi (30 câu ⟷ Toàn bộ) */}
              <div className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h4 className="text-[15px] font-semibold text-slate-900 dark:text-white">Số lượng câu</h4>
                  <p className="text-[15px] leading-6 text-slate-600 dark:text-slate-300 mt-0.5">
                    {selectedPaths.length > 1
                      ? `Tối đa ${sessionConfig.limit === '30' ? 60 : 150} câu`
                      : sessionConfig.limit === '30' ? 'Làm nhanh 30 câu hỏi ngẫu nhiên' : `Toàn bộ ${selectedDeckForModal.questionCount || 0} câu trong đề`}
                  </p>
                </div>

                {/* Capsule Switch (Chuẩn kích thước w-60 h-11) */}
                <div className="inline-flex p-1 w-full sm:w-60 h-11 rounded-2xl bg-slate-200/70 dark:bg-black/30 border border-slate-300/40 dark:border-white/10 shrink-0 self-start sm:self-auto items-center">
                  <button
                    type="button"
                    onClick={() => setSessionConfig(prev => ({ ...prev, limit: '30' }))}
                    className={`w-1/2 h-full flex items-center justify-center rounded-xl text-[15px] font-semibold transition-all ${
                      sessionConfig.limit === '30'
                        ? 'bg-white dark:bg-teal-500 text-teal-700 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {selectedPaths.length > 1 ? '60 câu' : '30 câu'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSessionConfig(prev => ({ ...prev, limit: 'full' }))}
                    className={`w-1/2 h-full flex items-center justify-center rounded-xl text-[15px] font-semibold transition-all ${
                      sessionConfig.limit === 'full'
                        ? 'bg-white dark:bg-teal-500 text-teal-700 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {selectedPaths.length > 1 ? 'Toàn bộ (≤150)' : 'Toàn bộ đề'}
                  </button>
                </div>
              </div>

            </div>

            </div>
            {/* Nút Bắt Đầu Làm Bài Lớn Nổi Bật */}
            <div className="shrink-0 border-t border-slate-100 pt-3 dark:border-white/10">
              <button
                type="button"
                onClick={() => {
                  const targetPath = selectedDeckForModal.path;
                  const params = new URLSearchParams({
                    mode: sessionConfig.mode,
                    shuffle: sessionConfig.shuffle ? 'true' : 'false',
                    limit: selectedPaths.length > 1 && sessionConfig.limit === '30' ? '60' : sessionConfig.limit,
                    fresh: '1'
                  });
                  if (selectedPaths.length > 1 && customWeights) params.set('weights', JSON.stringify(customWeights));
                  selectedPaths.filter(path => path !== targetPath).sort().forEach(path => params.append('deck', path));
                  setSelectedDeckForModal(null);
                  navigate(`/quiz/${encodeURIComponent(targetPath)}?${params.toString()}`);
                }}
                className="w-full min-h-12 rounded-xl bg-teal-700 px-4 py-3 text-center text-[15px] font-semibold text-white shadow-sm transition-colors hover:bg-teal-800 active:bg-teal-900 sm:text-base"
              >
                Bắt đầu làm bài
              </button>
            </div>
            </>
            )}
          </div>
        </div>, document.body
      )}

      {/* ========================================================================= */}
      {/* 5. MODAL MỞ KHÓA MÔN HỌC (BANKING & MÃ KÍCH HOẠT PRO)                     */}
      {/* ========================================================================= */}
      <UnlockSubjectModal
        isOpen={isUnlockModalOpen}
        onClose={() => setIsUnlockModalOpen(false)}
        item={subject}
        itemType="subject"
        onSuccess={() => setIsUnlockModalOpen(false)}
      />
    </div>
  );
}
