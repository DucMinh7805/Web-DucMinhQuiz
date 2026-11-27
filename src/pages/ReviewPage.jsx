import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, RotateCcw, CheckCircle2, XCircle, 
  Bookmark, Flag, BookOpen, Circle
} from 'lucide-react';
import DeepCitationCard from '../components/Quiz/DeepCitationCard';
import { motion } from 'motion/react';
import { useAuth } from '../context/AuthContext';
import { getQuestionImageUrls } from '../utils/imageHelper';
import usePageTitle from '../hooks/usePageTitle';
import {
  evaluateQuestionAnswer,
  hasQuestionAnswerKey,
  isOptionCorrect,
  QUESTION_EVALUATION,
  splitAnswerValues
} from '../utils/answerUtils';

export default function ReviewPage({
  questions,
  answers,
  flagged,
  score,
  subjectId,
  _deckId,
  deckName,
  onRetakeAll,
  onRetakeMistakes
}) {
  usePageTitle('Xem lại bài thi');
  const navigate = useNavigate();
  const { user } = useAuth();
  const [filter, setFilter] = useState('all'); // 'all' | 'correct' | 'wrong' | 'flagged'
  const [expandedExplanations, setExpandedExplanations] = useState({});

  const total = questions.length;
  const gradedTotal = questions.filter(hasQuestionAnswerKey).length;
  const ungradedCount = total - gradedTotal;
  const accuracy = gradedTotal > 0 ? Math.round((score / gradedTotal) * 100) : 0;
  const unansweredCount = questions.filter((question, idx) => hasQuestionAnswerKey(question) && splitAnswerValues(answers[idx]).length === 0).length;
  const wrongCount = Math.max(0, gradedTotal - score - unansweredCount);
  const retryCount = wrongCount + unansweredCount;
  const retryLabel = wrongCount > 0 && unansweredCount > 0
    ? `${retryCount} câu sai hoặc bỏ trống`
    : wrongCount > 0 ? `${wrongCount} câu sai` : `${unansweredCount} câu bỏ trống`;
  const flaggedCount = Object.values(flagged || {}).filter(Boolean).length;

  // Lọc câu hỏi theo tab
  const filteredIndices = questions.map((_, idx) => idx).filter(idx => {
    const evaluation = evaluateQuestionAnswer(questions[idx], answers[idx]);
    if (filter === 'correct') return evaluation === QUESTION_EVALUATION.CORRECT;
    if (filter === 'wrong') return evaluation === QUESTION_EVALUATION.INCORRECT && splitAnswerValues(answers[idx]).length > 0;
    if (filter === 'unanswered') return hasQuestionAnswerKey(questions[idx]) && splitAnswerValues(answers[idx]).length === 0;
    if (filter === 'ungraded') return evaluation === QUESTION_EVALUATION.UNGRADED;
    if (filter === 'flagged') return !!flagged[idx];
    return true;
  });

  const getEvaluation = (acc) => {
    if (acc >= 85) return { text: 'Xuất sắc! Nắm vững kiến thức lâm sàng', color: 'text-emerald-700 dark:text-emerald-300' };
    if (acc >= 70) return { text: 'Tốt! Đạt chuẩn năng lực', color: 'text-teal-700 dark:text-teal-300' };
    if (acc >= 50) return { text: 'Trung bình! Cần ôn luyện thêm các ca bệnh khó', color: 'text-amber-700 dark:text-amber-300' };
    return { text: 'Cần củng cố lại lý thuyết & cơ chế bệnh học', color: 'text-rose-700 dark:text-rose-300' };
  };

  const evaluation = gradedTotal > 0
    ? gradedTotal === unansweredCount
      ? { text: 'Bài chưa có câu trả lời', color: 'text-slate-700 dark:text-slate-300' }
      : getEvaluation(accuracy)
    : { text: 'Bộ đề chưa có barem để chấm tự động', color: 'text-blue-700 dark:text-blue-300' };

  return (
    <div className="min-h-screen bg-[#f4f8f7] px-4 py-5 text-slate-800 dark:bg-[#091b22] dark:text-slate-200 sm:px-6 sm:py-7 lg:px-10">
      <div className="w-full max-w-6xl mx-auto space-y-6">

        {/* Top Navigation */}
        <div className="flex items-center gap-2 sm:justify-between">
          <button
            onClick={() => navigate(subjectId ? `/subject/${subjectId}` : '/')}
            className="flex min-h-11 min-w-0 flex-1 items-center justify-center rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs font-semibold text-slate-700 transition-colors hover:text-teal-700 dark:border-white/10 dark:bg-[#0b1120]/90 dark:text-slate-300 sm:flex-none sm:px-4 sm:text-sm"
          >
            <ArrowLeft className="mr-1.5 h-4 w-4 shrink-0" />
            <span className="sm:hidden">Danh sách đề</span><span className="hidden sm:inline">Về danh sách đề thi</span>
          </button>
          
          <button
            onClick={() => navigate('/mistakes')}
            className="flex min-h-11 min-w-0 flex-1 items-center justify-center rounded-xl border border-teal-200 bg-teal-50 px-2 py-2 text-xs font-semibold text-teal-700 transition-colors hover:bg-teal-100 dark:border-teal-800/40 dark:bg-teal-950/40 dark:text-teal-300 sm:flex-none sm:px-4 sm:text-sm"
          >
            <Bookmark className="mr-1.5 h-4 w-4 shrink-0" />
            <span className="sm:hidden">Sổ câu sai ({user?.mistakes?.length || 0})</span><span className="hidden sm:inline">Sổ tay câu sai ({user?.mistakes?.length || 0})</span>
          </button>
        </div>

        {/* Score Summary Card */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden rounded-[28px] border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#0c1222] sm:p-8"
        >
          <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            {/* Left: Accuracy Circle */}
            <div className="flex min-w-0 items-center gap-3 sm:gap-6">
              <div className="relative h-20 w-20 shrink-0 min-[400px]:h-24 min-[400px]:w-24 sm:h-28 sm:w-28">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="42" stroke="currentColor" strokeWidth="8" fill="transparent" className="text-slate-100 dark:text-white/10" />
                  <circle
                    cx="50"
                    cy="50"
                    r="42"
                    stroke="currentColor"
                    strokeWidth="8"
                    fill="transparent"
                    strokeDasharray="263.9"
                    strokeDashoffset={263.9 - (263.9 * accuracy) / 100}
                    strokeLinecap="round"
                    className={`${accuracy >= 70 ? 'text-teal-500' : accuracy >= 50 ? 'text-amber-500' : 'text-rose-500'} transition-all duration-1000 ease-out`}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">{gradedTotal > 0 ? `${accuracy}%` : '—'}</span>
                  <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Chính xác</span>
                </div>
              </div>

              <div className="min-w-0">
                <span className="text-xs font-semibold text-teal-700 dark:text-teal-400 uppercase tracking-wider">{deckName || 'Tổng kết bài thi'}</span>
                <h2 className="mt-1 text-lg font-semibold tracking-tight text-slate-900 dark:text-white min-[400px]:text-xl sm:text-2xl">Kết quả bài làm</h2>
                <div className={`mt-2 flex items-start text-sm font-medium leading-5 ${evaluation.color}`}>
                  {evaluation.text}
                </div>
              </div>
            </div>

            {/* Right: Quick Stats */}
            <div className="grid w-full grid-cols-3 divide-x divide-slate-200 border-y border-slate-200 py-3 dark:divide-white/10 dark:border-white/10 md:w-auto md:min-w-72 md:border-y-0 md:py-0">
              <div className="min-w-0 px-2 text-center sm:px-4">
                <div className="text-xl font-semibold text-emerald-700 dark:text-emerald-300">{score}</div>
                <div className="text-xs text-slate-600 dark:text-slate-400">Câu đúng</div>
              </div>
              <div className="min-w-0 px-2 text-center sm:px-4">
                <div className="text-xl font-semibold text-rose-700 dark:text-rose-300">{wrongCount}</div>
                <div className="text-xs text-slate-600 dark:text-slate-400">Câu sai</div>
              </div>
              <div className="min-w-0 px-2 text-center sm:px-4">
                <div className="text-xl font-semibold text-amber-700 dark:text-amber-300">{unansweredCount}</div>
                <div className="text-xs leading-4 text-slate-600 dark:text-slate-400">Bỏ trống</div>
              </div>
            </div>
          </div>
          {ungradedCount > 0 && <p className="mt-4 text-sm text-blue-700 dark:text-blue-300">{ungradedCount} câu chưa có barem để chấm tự động.</p>}

          {/* Action Buttons */}
          <div className="mt-6 flex flex-col gap-2.5 border-t border-slate-100 pt-5 dark:border-white/10 min-[400px]:flex-row min-[400px]:flex-wrap sm:gap-3 sm:pt-6">
            {retryCount > 0 && onRetakeMistakes && (
              <button
                type="button"
                onClick={onRetakeMistakes}
                className="flex min-h-11 flex-1 items-center justify-center rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
              >
                <RotateCcw className="w-4 h-4 mr-2" />
                Ôn lại {retryLabel}
              </button>
            )}

            {onRetakeAll && (
              <button
                type="button"
                onClick={onRetakeAll}
                className="flex min-h-11 flex-1 items-center justify-center rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/5"
              >
                <RotateCcw className="w-4 h-4 mr-2" />
                Làm lại toàn bộ đề
              </button>
            )}
          </div>
        </motion.div>

        {/* Question Filter Pills */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setFilter('all')}
              className={`px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold transition-all ${
                filter === 'all'
                  ? 'bg-gradient-to-r from-teal-500 to-cyan-500 text-white shadow-sm'
                  : 'bg-white dark:bg-[#0b1120] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10'
              }`}
            >
              Tất cả ({total})
            </button>
            <button
              onClick={() => setFilter('correct')}
              className={`px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold transition-all ${
                filter === 'correct'
                  ? 'bg-emerald-500 text-white shadow-sm'
                  : 'bg-white dark:bg-[#0b1120] text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 border border-slate-200 dark:border-white/10'
              }`}
            >
              Câu đúng ({score})
            </button>
            <button
              onClick={() => setFilter('wrong')}
              className={`px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold transition-all ${
                filter === 'wrong'
                  ? 'bg-rose-500 text-white shadow-sm'
                  : 'bg-white dark:bg-[#0b1120] text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 border border-slate-200 dark:border-white/10'
              }`}
            >
              Câu sai ({wrongCount})
            </button>
            {unansweredCount > 0 && (
              <button
                onClick={() => setFilter('unanswered')}
                className={`rounded-2xl px-4 py-2 text-xs font-bold transition-all sm:text-sm ${filter === 'unanswered' ? 'bg-amber-600 text-white' : 'border border-slate-200 bg-white text-amber-800 hover:bg-amber-50 dark:border-white/10 dark:bg-[#0b1120] dark:text-amber-300'}`}
              >
                Bỏ trống ({unansweredCount})
              </button>
            )}
            {ungradedCount > 0 && (
              <button
                onClick={() => setFilter('ungraded')}
                className={`px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold transition-all ${
                  filter === 'ungraded'
                    ? 'bg-blue-500 text-white shadow-sm'
                    : 'bg-white dark:bg-[#0b1120] text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/30 border border-slate-200 dark:border-white/10'
                }`}
              >
                Chưa chấm tự động ({ungradedCount})
              </button>
            )}
            {flaggedCount > 0 && (
              <button
                onClick={() => setFilter('flagged')}
                className={`px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold transition-all ${
                  filter === 'flagged'
                    ? 'bg-amber-500 text-white shadow-sm'
                    : 'bg-white dark:bg-[#0b1120] text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30 border border-slate-200 dark:border-white/10'
                }`}
              >
                Cắm cờ ({flaggedCount})
              </button>
            )}
          </div>

          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Hiển thị {filteredIndices.length} câu
          </span>
        </div>

        {/* Detailed Questions Review List */}
        <div className="space-y-4">
          {filteredIndices.length === 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white px-5 py-10 text-center dark:border-white/10 dark:bg-[#0c1222]">
              <p className="text-sm text-slate-600 dark:text-slate-300">Không có câu nào trong mục này.</p>
              <button type="button" onClick={() => setFilter('all')} className="mt-3 min-h-11 text-sm font-semibold text-teal-700 hover:underline dark:text-teal-300">Xem tất cả câu</button>
            </div>
          )}
          {filteredIndices.map(idx => {
            const q = questions[idx];
            const userAns = answers[idx];
            const questionEvaluation = evaluateQuestionAnswer(q, userAns);
            const isCorrect = questionEvaluation === QUESTION_EVALUATION.CORRECT;
            const isUngraded = questionEvaluation === QUESTION_EVALUATION.UNGRADED;
            const isFlag = !!flagged[idx];
            const parsedOptions = Array.isArray(q.parsedOptions)
              ? q.parsedOptions
              : Array.isArray(q.options)
                ? q.options.map(option => typeof option === 'string' ? option : option.text).filter(Boolean)
                : typeof q.options === 'string' ? q.options.split('|') : [];
            const imageUrls = getQuestionImageUrls(q.image || q.imageUrl);
            const isExplanationOpen = Boolean(expandedExplanations[idx]);

            const userArr = splitAnswerValues(userAns);
            const isUnanswered = userArr.length === 0 && !isUngraded;

            return (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`rounded-3xl border bg-white/90 p-4 shadow-sm transition-colors dark:bg-[#0b1120]/90 sm:p-7 ${
                  isUnanswered
                    ? 'border-slate-200/80 dark:border-white/10'
                    : isUngraded
                    ? 'border-blue-300/80 dark:border-blue-900/60 bg-blue-50/20 dark:bg-blue-950/15'
                    : isCorrect 
                    ? 'border-slate-200/80 dark:border-white/10' 
                    : 'border-rose-300/80 dark:border-rose-900/60 bg-rose-50/20 dark:bg-rose-950/15'
                }`}
              >
                {/* Header of Question Card */}
                <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100 dark:border-white/10">
                  <div className="flex items-center space-x-2.5">
                    <span className={`flex h-9 w-9 items-center justify-center rounded-xl text-sm font-semibold ${
                      isUnanswered
                        ? 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300'
                        : isUngraded
                        ? 'bg-blue-500/20 text-blue-700 dark:text-blue-300'
                        : isCorrect 
                        ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300' 
                        : 'bg-rose-500/20 text-rose-700 dark:text-rose-300'
                    }`}>
                      {idx + 1}
                    </span>
                    <span className={`flex items-center rounded-xl px-3 py-1.5 text-xs font-semibold ${
                      isUnanswered
                        ? 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300'
                        : isUngraded
                        ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30'
                        : isCorrect 
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30' 
                        : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30'
                    }`}>
                      {isUnanswered ? <Circle className="w-3.5 h-3.5 mr-1.5" /> : isUngraded ? <Bookmark className="w-3.5 h-3.5 mr-1.5" /> : isCorrect ? <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" /> : <XCircle className="w-3.5 h-3.5 mr-1.5" />}
                      {isUngraded ? 'Chưa chấm tự động' : isCorrect ? 'Đã trả lời đúng' : (userArr.length > 0 ? 'Đã trả lời sai' : 'Chưa trả lời')}
                    </span>
                  </div>

                  <div className="flex items-center space-x-2">
                    {q.publicId && (
                      <span className="hidden sm:inline text-[10px] font-mono font-semibold tracking-wide text-slate-400 dark:text-slate-500" title="Mã câu hỏi để báo lỗi">
                        ID {q.publicId}
                      </span>
                    )}
                    {isFlag && (
                      <span className="text-xs font-bold text-amber-700 dark:text-amber-400 bg-amber-500/15 px-2.5 py-1 rounded-lg border border-amber-500/30 flex items-center">
                        <Flag className="w-3.5 h-3.5 mr-1 fill-amber-500 text-amber-500" />
                        Cắm cờ
                      </span>
                    )}
                  </div>
                </div>

                {/* Question Content */}
                <div className="mb-4 whitespace-pre-line text-base font-semibold leading-relaxed text-slate-900 dark:text-white sm:text-lg">
                  {q.question}
                </div>

                {/* Question Image Preview if available */}
                {imageUrls.thumbnailUrl && (
                  <div className="mb-4 rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 max-h-64 flex items-center justify-center bg-slate-950/80">
                    <img 
                      src={imageUrls.thumbnailUrl}
                      alt="Hình ảnh câu hỏi" 
                      loading="lazy"
                      className="max-h-64 w-auto object-contain"
                    />
                  </div>
                )}

                {/* Options Review Breakdown */}
                {parsedOptions.length > 0 ? (
                  <div className="mb-4 divide-y divide-slate-200 border-y border-slate-200 dark:divide-white/10 dark:border-white/10">
                    {parsedOptions.map((opt, optIdx) => {
                      const isUserChoice = userArr.includes(opt);
                      const isRightChoice = isOptionCorrect(opt, optIdx, q.answer);

                      let optClass = 'flex items-start gap-3 px-2 py-3 text-sm leading-6 sm:px-3 ';
                      if (isRightChoice) {
                        optClass += 'bg-emerald-50/70 text-emerald-950 dark:bg-emerald-950/30 dark:text-emerald-200';
                      } else if (isUserChoice && !isRightChoice) {
                        optClass += 'bg-rose-50/70 text-rose-950 dark:bg-rose-950/30 dark:text-rose-200';
                      } else {
                        optClass += 'text-slate-700 dark:text-slate-300';
                      }

                      return (
                        <div key={optIdx} className={optClass}>
                          <span className={`w-5 shrink-0 font-semibold ${isRightChoice ? 'text-emerald-700 dark:text-emerald-300' : isUserChoice ? 'text-rose-700 dark:text-rose-300' : ''}`}>{String.fromCharCode(65 + optIdx)}.</span>
                          <span className="min-w-0 flex-1">{opt}</span>
                          {isRightChoice && <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300" aria-label="Đáp án đúng" />}
                          {isUserChoice && !isRightChoice && <XCircle className="mt-1 h-4 w-4 shrink-0 text-rose-700 dark:text-rose-300" aria-label="Bạn đã chọn sai" />}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  /* Short answer user response display */
                  <div className="space-y-2.5 mb-5">
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-1">
                      <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                        Câu trả lời của bạn:
                      </span>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {userAns || <span className="text-slate-400 italic">Chưa trả lời</span>}
                      </p>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setExpandedExplanations(current => ({ ...current, [idx]: !current[idx] }))}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl px-2 py-2 text-sm font-semibold text-teal-800 transition-colors hover:bg-teal-50 dark:text-teal-200 dark:hover:bg-teal-950/30"
                  aria-expanded={isExplanationOpen}
                >
                  <BookOpen className="w-4 h-4" />
                  {isExplanationOpen ? 'Ẩn giải thích & nguồn' : 'Xem giải thích & nguồn'}
                </button>

                {isExplanationOpen && (
                  <div className="mt-3">
                    <DeepCitationCard question={q} explanation={q.explanation} />
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>

      </div>
    </div>
  );
}
