import { Check, X, EyeOff, Eye } from 'lucide-react';
import { motion } from 'motion/react';

// One readable answer row: the letter identifies the option and the row carries its state.
export default function OptionItem({ index, option, isSelected, isCorrect, isAnswered, mode,
  isMultiple, isEliminated, onSelect, onToggleEliminate, disabled }) {
  const letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
  const letter = letters[index] || `${index + 1}`;
  const reveal = mode === 'tutor' && isAnswered;
  const rowTone = reveal && isCorrect
    ? 'border-l-emerald-500 bg-emerald-50/80 text-emerald-950 dark:bg-emerald-950/30 dark:text-emerald-100'
    : reveal && isSelected
      ? 'border-l-rose-500 bg-rose-50/80 text-rose-950 dark:bg-rose-950/30 dark:text-rose-100'
      : isEliminated
        ? 'border-l-transparent bg-slate-50/60 text-slate-400 dark:bg-white/[0.03] dark:text-slate-500'
        : isSelected
          ? 'border-l-teal-500 bg-teal-50/80 text-slate-900 dark:bg-teal-950/35 dark:text-white'
          : 'border-l-transparent bg-transparent text-slate-800 hover:bg-slate-50/70 dark:text-slate-100 dark:hover:bg-white/[0.04]';

  return (
    <motion.div
      initial={{ opacity: 0, y: 3 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.15, delay: index * 0.02 }}
      className={`group flex min-w-0 items-stretch border-b border-l-[3px] border-b-slate-200/70 transition-colors dark:border-b-white/10 ${rowTone}`}
    >
      <button
        type="button"
        aria-pressed={isSelected}
        aria-label={`${isMultiple ? 'Chọn nhiều đáp án' : 'Chọn đáp án'} ${letter}: ${option}`}
        disabled={disabled || isEliminated}
        onClick={onSelect}
        className="flex min-h-14 min-w-0 flex-1 items-start gap-2.5 px-2.5 py-3.5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-500 sm:gap-3 sm:px-4 sm:py-4"
      >
        <span aria-hidden="true" className={`w-6 shrink-0 pt-0.5 text-base font-semibold ${isSelected ? 'text-teal-700 dark:text-teal-300' : ''}`}>{letter}.</span>
        <span className={`min-w-0 flex-1 break-words text-[15px] font-normal leading-6 sm:text-base sm:leading-7 ${isEliminated ? 'line-through' : ''}`}>{option}</span>
      </button>
      {reveal ? (
        (isCorrect || isSelected) && <span className={`flex w-10 shrink-0 items-center justify-center ${isCorrect ? 'text-emerald-600' : 'text-rose-600'}`} aria-label={isCorrect ? 'Đáp án đúng' : 'Đáp án đã chọn sai'}>
          {isCorrect ? <Check className="h-5 w-5" /> : <X className="h-5 w-5" />}
        </span>
      ) : (
        <button
          type="button"
          onClick={onToggleEliminate}
          className={`flex w-10 shrink-0 items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-500 ${isEliminated ? 'text-teal-700 dark:text-teal-300' : 'text-slate-400 hover:text-slate-600 dark:text-slate-500'}`}
          aria-label={isEliminated ? `Bỏ loại trừ đáp án ${letter}` : `Loại trừ đáp án ${letter}`}
          title={isEliminated ? 'Bỏ loại trừ' : 'Loại trừ'}
        >
          {isEliminated ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
        </button>
      )}
    </motion.div>
  );
}
