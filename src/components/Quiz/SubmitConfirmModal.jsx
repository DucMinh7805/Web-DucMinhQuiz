import { Flag, Send } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import QuizMascot from './QuizMascot';

export default function SubmitConfirmModal({ isOpen, onClose, onConfirm, onReviewUnanswered,
  totalQuestions, answeredCount, flaggedCount, isSubmitting = false, error = '' }) {
  if (!isOpen) return null;
  const unansweredCount = Math.max(0, totalQuestions - answeredCount);

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 sm:items-center sm:p-4" onClick={() => { if (!isSubmitting) onClose(); }}>
        <motion.div
          role="dialog" aria-modal="true" aria-labelledby="submit-title"
          initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24 }}
          onClick={event => event.stopPropagation()}
          className="quiz-safe-bottom w-full max-w-md rounded-t-[28px] bg-white px-5 pb-6 pt-5 text-slate-900 shadow-2xl dark:bg-[#0b1120] dark:text-white sm:rounded-3xl sm:p-7"
        >
          <div className="mx-auto mb-5 h-1 w-10 rounded-full bg-slate-200 sm:hidden dark:bg-white/20" />
          <div className="flex items-center justify-between gap-3">
            <h2 id="submit-title" className="text-2xl font-semibold tracking-tight">Chốt bài nhé?</h2>
            <QuizMascot expression={unansweredCount > 0 ? 'think' : 'celebrate'} />
          </div>
          <p className="mt-2 text-[15px] leading-6 text-slate-600 dark:text-slate-300">
            {unansweredCount > 0 ? `Còn ${unansweredCount} câu chưa trả lời. Bro có thể xem lại trước khi nộp.` : 'Đã trả lời tất cả câu hỏi. Sẵn sàng xem kết quả rồi!'}
          </p>
          <div className="mt-5 flex items-center justify-between border-y border-slate-200 py-3 text-sm dark:border-white/10">
            <span>Đã trả lời</span><strong className="font-semibold">{answeredCount}/{totalQuestions}</strong>
          </div>
          {flaggedCount > 0 && <p className="mt-3 flex items-center gap-2 text-sm text-amber-700 dark:text-amber-300"><Flag className="h-4 w-4" />{flaggedCount} câu đã đánh dấu để xem lại</p>}
          {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/30 dark:text-rose-300">{error}</p>}
          <div className="mt-6 grid grid-cols-2 gap-2.5">
            <button type="button" onClick={unansweredCount > 0 ? onReviewUnanswered : onClose} disabled={isSubmitting} className="min-h-12 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-700 disabled:opacity-50 dark:border-white/15 dark:text-slate-200">
              {unansweredCount > 0 ? 'Xem câu chưa làm' : 'Tiếp tục làm'}
            </button>
            <button type="button" onClick={onConfirm} disabled={isSubmitting} className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-teal-600 px-3 text-sm font-semibold text-white disabled:opacity-50 hover:bg-teal-700">
              <Send className="h-4 w-4" />{isSubmitting ? 'Đang lưu...' : 'Nộp bài'}
            </button>
          </div>
          <p className="mt-4 text-center text-xs text-slate-500 dark:text-slate-400">Nộp bài sẽ kết thúc lượt làm và mở kết quả.</p>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
