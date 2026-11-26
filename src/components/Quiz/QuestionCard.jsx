import { useState, useMemo, useEffect, useRef } from 'react';
import {
  ArrowRight, BookOpen, Flag, Pencil, Ellipsis
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import ReportIssueModal from './ReportIssueModal';
import { motion, AnimatePresence } from 'motion/react';
import OptionItem from './OptionItem';
import DeepCitationCard from './DeepCitationCard';
import QuestionVignette from './Question/QuestionVignette';
import QuestionResultBanner from './Question/QuestionResultBanner';
import {
  evaluateQuestionAnswer,
  isOptionCorrect,
  QUESTION_EVALUATION
} from '../../utils/answerUtils';

/**
 * QuestionCard: Khung làm bài trắc nghiệm thông minh
 * - TỰ ĐỘNG NHẬN DIỆN câu hỏi Đơn hoặc Nhiều đáp án đúng (Checkbox)
 * - Tách bạch đáp án chuẩn thành từng Tag rõ ràng, không bị dính chuỗi
 * - Hỗ trợ vuốt chạm cảm ứng trái / phải trên Mobile & Tablet
 */
export default function QuestionCard({
  questionIndex,
  question,
  options,
  selectedAnswer,
  draftAnswer,
  onDraftAnswer,
  mode, // 'tutor' | 'exam'
  eliminatedOptions = {},
  onSelectOption,
  onToggleEliminate,
  onPrev,
  onNext
}) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [reportOpen, setReportOpen] = useState(false);
  const [showExplanation, setShowExplanation] = useState(false);
  const [multiSelected, setMultiSelected] = useState([]);
  const [shortAnswerText, setShortAnswerText] = useState('');
  const cardTopRef = useRef(null);

  // Danh sách đáp án chuẩn
  const correctAnswers = useMemo(() => {
    if (!question || !question.answer) return [];
    if (Array.isArray(question.answer)) return question.answer.map(String);
    return String(question.answer).split('|').map(s => s.trim()).filter(Boolean);
  }, [question]);

  // Tự động nhận diện câu hỏi nhiều đáp án đúng (Checkbox)
  const isMultiple = useMemo(() => {
    if (question?.type === 'multiple' || question?.type === 'checkbox') return true;
    return correctAnswers.length > 1;
  }, [question, correctAnswers]);

  // Danh sách đáp án người dùng đã chọn
  const userAnswersList = useMemo(() => {
    if (selectedAnswer === undefined || selectedAnswer === null) return [];
    if (Array.isArray(selectedAnswer)) return selectedAnswer.map(String);
    return String(selectedAnswer).split('|').map(s => s.trim()).filter(Boolean);
  }, [selectedAnswer]);

  const isAnswered = Array.isArray(selectedAnswer)
    ? selectedAnswer.length > 0
    : selectedAnswer !== undefined && selectedAnswer !== null && String(selectedAnswer).trim() !== '';

  // Kiểm tra tính đúng đắn của toàn bộ câu hỏi
  const isCorrect = useMemo(() => {
    if (!isAnswered) return false;
    return evaluateQuestionAnswer(question, selectedAnswer) === QUESTION_EVALUATION.CORRECT;
  }, [isAnswered, question, selectedAnswer]);

  // Reset multiSelected khi chuyển câu
  useEffect(() => {
    if (isAnswered) {
      setMultiSelected(userAnswersList);
    } else {
      setMultiSelected(Array.isArray(draftAnswer) ? draftAnswer : []);
    }
  }, [questionIndex, selectedAnswer, draftAnswer, isAnswered, userAnswersList]);

  // Sync shortAnswerText với selectedAnswer khi chuyển câu (controlled input)
  useEffect(() => {
    const isShortAnswer = question?.type === 'short_answer' || question?.type === 'fill_in_blank';
    setShortAnswerText(
      isShortAnswer ? String(isAnswered ? selectedAnswer : draftAnswer || '') : ''
    );
  }, [questionIndex, question?.type, selectedAnswer, draftAnswer, isAnswered]);

  useEffect(() => {
    setShowExplanation(false);
  }, [questionIndex, question?.publicId, question?.id]);


  // Thao tác vuốt cảm ứng trên Điện thoại / Tablet
  const touchStartXRef = useRef(null);
  const touchStartYRef = useRef(null);

  const handleTouchStart = (e) => {
    touchStartXRef.current = e.touches[0].clientX;
    touchStartYRef.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e) => {
    if (touchStartXRef.current === null || touchStartYRef.current === null) return;
    const touchEndX = e.changedTouches[0].clientX;
    const touchEndY = e.changedTouches[0].clientY;
    
    const deltaX = touchEndX - touchStartXRef.current;
    const deltaY = touchEndY - touchStartYRef.current;

    if (Math.abs(deltaX) > 60 && Math.abs(deltaX) > Math.abs(deltaY) * 1.5) {
      if (deltaX < 0 && onNext) {
        onNext();
      } else if (deltaX > 0 && onPrev) {
        onPrev();
      }
    }
    touchStartXRef.current = null;
    touchStartYRef.current = null;
  };

  useEffect(() => {
    if (cardTopRef.current) {
      cardTopRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [questionIndex]);

  // Xử lý chọn đáp án
  const handleOptionClick = (opt) => {
    if (mode === 'tutor' && isAnswered) return;

    if (isMultiple) {
      // Toggle lựa chọn trong câu nhiều đáp án
      const updated = multiSelected.includes(opt)
        ? multiSelected.filter(item => item !== opt)
        : [...multiSelected, opt];
      
      setMultiSelected(updated);
      onDraftAnswer?.(updated);
      
      if (mode === 'exam') {
        onSelectOption(updated);
      }
    } else {
      // Câu đơn đáp án: Chọn là nộp ngay
      onSelectOption(opt);
    }
  };

  // Xác nhận nộp câu nhiều đáp án (Tutor Mode)
  const handleConfirmMultiChoice = () => {
    if (multiSelected.length === 0) return;
    onSelectOption(multiSelected);
  };

  // Nội dung câu hỏi và Dữ kiện đi kèm
  const leadIn = question?.question ? String(question.question).trim() : '';
  const vignetteContent = question?.vignette ? String(question.vignette).trim() : '';
  const hasVignette = Boolean(vignetteContent || question?.imageUrl || question?.image);

  return (
    <div 
      ref={cardTopRef} 
      className="w-full max-w-6xl lg:flex"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={questionIndex}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="mx-auto w-full max-w-3xl lg:flex-1 bg-white dark:bg-[#0c1222] px-4 pb-8 pt-0 sm:rounded-3xl sm:border sm:border-slate-200/50 sm:p-7 lg:p-8 dark:sm:border-white/10 relative"
        >
          <div className="grid grid-cols-1 gap-5 items-start">
            
            {/* ================================================================= */}
            {/* CỘT TRÁI (LG: 7 COLUMNS): DỮ KIỆN + CÂU HỎI + CÁC LỰA CHỌN A,B,C,D */}
            {/* ================================================================= */}
            <div className="space-y-4">
              
              {/* Top Badge Row */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {isMultiple && !/^chọn\s+nhiều\s+đáp\s+án/i.test(leadIn) && (
                    <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800 dark:bg-teal-500/10 dark:text-teal-200">
                      Chọn nhiều đáp án
                    </span>
                  )}
                </div>
                <details className="relative ml-auto shrink-0 text-sm">
                  <summary className="flex h-9 w-9 cursor-pointer list-none items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10" aria-label="Thao tác với câu hỏi"><Ellipsis className="h-5 w-5" /></summary>
                  <div className="absolute right-0 top-10 z-10 w-44 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-white/10 dark:bg-slate-900">
                    {question?.publicId && <span className="block px-2 py-1 text-xs text-slate-500">ID {question.publicId}</span>}
                    <button type="button" onClick={() => setReportOpen(true)} className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-amber-700 hover:bg-amber-50"><Flag className="h-4 w-4" />Báo lỗi</button>
                    {user?.role === 'admin' && <button type="button" onClick={() => navigate(`/admin/content?q=${question.publicId || question.id}`)} className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-teal-700 hover:bg-teal-50"><Pencil className="h-4 w-4" />Sửa câu</button>}
                  </div>
                </details>
              </div>

              {/* Dữ kiện câu hỏi & Hình ảnh (Nếu có) */}
              {hasVignette && (
                <QuestionVignette 
                  vignette={vignetteContent} 
                  image={question?.image || question?.imageUrl}
                />
              )}

              {/* Nội dung câu hỏi đầy đủ (giữ nguyên không bị cắt dòng) */}
              <h3 className="text-[17px] sm:text-lg font-semibold text-slate-900 dark:text-white leading-[1.55] pt-1 whitespace-pre-line">
                {leadIn}
              </h3>

              {/* Danh sách lựa chọn A, B, C, D HOẶC Ô điền từ (Short Answer) */}
              <div className="border-t border-slate-200/70 pt-1 dark:border-white/10">
                {question.type === 'short_answer' || question.type === 'fill_in_blank' ? (
                  <form 
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (mode === 'tutor' && isAnswered) return;
                      const val = shortAnswerText.trim();
                      // Lưu câu trả lời vào answers state (kể cả khi bỏ trống)
                      onSelectOption(val || "Không trả lời");
                    }}
                    className="flex flex-col space-y-3"
                  >
                    <textarea
                      name="shortAnswer"
                      rows="3"
                      placeholder="Nhập câu trả lời của bạn vào đây..."
                      disabled={mode === 'tutor' && isAnswered}
                      value={shortAnswerText}
                      onChange={(e) => {
                        const nextValue = e.target.value;
                        setShortAnswerText(nextValue);
                        onDraftAnswer?.(nextValue);
                        // Thi thử cho phép chuyển câu tự do, nên lưu ngay từng lần
                        // nhập để không mất đáp án nếu người dùng chưa bấm Nộp.
                        if (mode === 'exam') onSelectOption(nextValue);
                      }}
                      className="w-full bg-slate-50 dark:bg-slate-800/50 text-slate-900 dark:text-white p-4 rounded-2xl border border-slate-200 dark:border-slate-700 focus:border-teal-500 focus:ring-1 focus:ring-teal-500 outline-none resize-none transition-all disabled:opacity-70 text-sm"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          e.currentTarget.form.requestSubmit();
                        }
                      }}
                    />
                    {(!isAnswered || mode === 'exam') && (
                      <button
                        type="submit"
                        className="self-end px-6 py-2.5 bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-400 hover:to-cyan-400 text-white font-bold text-xs sm:text-sm rounded-xl shadow-sm transition-all"
                      >
                        Nộp câu trả lời
                      </button>
                    )}
                  </form>
                ) : (
                  options.map((opt, idx) => {
                    const isOptSelected = isMultiple
                      ? (isAnswered ? userAnswersList.includes(opt) : multiSelected.includes(opt))
                      : (selectedAnswer === opt);

                    const isOptCorrect = isOptionCorrect(opt, idx, question.answer);

                    return (
                      <OptionItem
                        key={`${questionIndex}-${idx}`}
                        index={idx}
                        option={opt}
                        isSelected={isOptSelected}
                        isCorrect={isOptCorrect}
                        isAnswered={isAnswered}
                        mode={mode}
                        isMultiple={isMultiple}
                        isEliminated={!!eliminatedOptions[idx]}
                        onSelect={() => handleOptionClick(opt)}
                        onToggleEliminate={() => onToggleEliminate(idx)}
                        disabled={mode === 'tutor' && isAnswered}
                      />
                    );
                  })
                )}
              </div>

              {/* Nút xác nhận câu trả lời khi là câu hỏi nhiều đáp án ở chế độ Luyện tập */}
              {isMultiple && mode === 'tutor' && !isAnswered && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={handleConfirmMultiChoice}
                    disabled={multiSelected.length === 0}
                    className="flex min-h-12 w-full items-center justify-center rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-50 group"
                  >
                    <span>Xác nhận chọn {multiSelected.length} đáp án</span>
                    <ArrowRight className="w-4 h-4 ml-1.5 group-hover:translate-x-0.5 transition-transform" />
                  </button>
                </div>
              )}
            </div>

            {/* ================================================================= */}
            {/* CỘT PHẢI (LG: 5 COLUMNS): LỜI GIẢI THÍCH, CƠ CHẾ & TRÍCH DẪN SÂU */}
            {/* ================================================================= */}
            <div className={`${mode === 'tutor' && isAnswered ? '' : 'hidden'} space-y-4`}>
              
              {/* Khi ĐÃ TRẢ LỜI ở Tutor Mode: Hiển thị kết quả + Deep Citation */}
              {mode === 'tutor' && isAnswered ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="space-y-3.5"
                >
                  {/* Result Mini Banner */}
                  <QuestionResultBanner 
                    question={question} 
                    isCorrect={isCorrect} 
                    correctAnswers={correctAnswers} 
                    isMultiple={isMultiple} 
                  />

                  <button
                    type="button"
                    onClick={() => setShowExplanation(value => !value)}
                    className="w-full px-4 py-3 rounded-2xl border border-teal-500/30 bg-teal-500/10 text-teal-800 dark:text-teal-200 text-sm font-extrabold flex items-center justify-center gap-2 hover:bg-teal-500/15 transition-colors"
                    aria-expanded={showExplanation}
                  >
                    <BookOpen className="w-4 h-4" />
                    {showExplanation ? 'Ẩn giải thích & nguồn' : 'Xem giải thích & nguồn'}
                  </button>

                  {showExplanation && (
                    <DeepCitationCard
                      question={question}
                      explanation={question.explanation}
                    />
                  )}
                </motion.div>
              ) : null}

            </div>

          </div>
        </motion.div>
      </AnimatePresence>

      <ReportIssueModal open={reportOpen} onClose={() => setReportOpen(false)} questionId={question?.publicId || question?.id} deckPath={question?.deckPath} />
    </div>
  );
}
