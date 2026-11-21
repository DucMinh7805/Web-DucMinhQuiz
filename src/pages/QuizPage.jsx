import { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useParams, useSearchParams, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { shuffleArray } from '../utils/shuffle';
import { getQuestionImageUrls } from '../utils/imageHelper';
import {
  evaluateQuestionAnswer,
  getStableQuestionId,
  QUESTION_EVALUATION
} from '../utils/answerUtils';

import { ArrowLeft, Clock, BookOpen } from 'lucide-react';
import QuizBottomBar from '../components/Quiz/QuizBottomBar';
import QuestionCard from '../components/Quiz/QuestionCard';
import SubmitConfirmModal from '../components/Quiz/SubmitConfirmModal';
import ReviewPage from './ReviewPage';
import usePageTitle from '../hooks/usePageTitle';
import { safelyDecodeURIComponent } from '../../shared/routePath.js';
import { getCatalogDeckName, getCatalogSubjectName } from '../utils/catalogLabels';
import { getSessionDeckPaths, getSessionWeights, sampleMergedQuestions, questionResumeSignature } from '../utils/quizSession';
import {
  clearAttemptCache,
  createAttemptId,
  getAttemptCacheKey,
  readAttemptCache,
  writeAttemptCache
} from '../utils/quizAttemptCache';

/**
 * QuizPage: Phòng thi & luyện tập trắc nghiệm Y khoa
 * - Nhận diện Chế độ Luyện tập (Tutor) & Chế độ Thi thử (Exam) từ trang chọn đề
 * - Hiển thị Tên Môn Học & Tên Đề Thi chuẩn Tiếng Việt từ Manifest/Google Sheet
 * - Hỗ trợ thao tác vuốt sang trái/phải trên Mobile/Tablet để đổi câu mượt mà
 */
export default function QuizPage({ getQuestionsByDeckPath, manifest }) {
  usePageTitle('Phòng thi');
  const { deckPath } = useParams();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, updateProgress } = useAuth();

  const rawPath = location.pathname.replace(/^\/quiz\/?/, '');
  const actualPath = safelyDecodeURIComponent(rawPath || deckPath || '');
  const pathParts = actualPath.split('/').filter(Boolean);
  const subjectId = pathParts[0] || '';
  const deckId = pathParts.slice(1).join('/') || '';
  const sessionDeckPaths = useMemo(() => getSessionDeckPaths(actualPath, location.search), [actualPath, location.search]);

  // Chế độ thi: Nhận từ query param ?mode=exam hoặc ?mode=tutor (mặc định 'tutor')
  const initialMode = searchParams.get('mode') === 'exam' ? 'exam' : 'tutor';
  const isShuffleEnabled = searchParams.get('shuffle') !== 'false';
  const questionLimit = searchParams.get('limit') || 'full';
  const mergedSession = sessionDeckPaths.length > 1;
  const sessionWeights = useMemo(() => getSessionWeights(sessionDeckPaths, location.search), [sessionDeckPaths, location.search]);
  const samplingKey = mergedSession ? `sample-v2:${questionLimit === 'full' ? 150 : 60}:${JSON.stringify(sessionWeights)}` : questionLimit;
  const [mode, setMode] = useState(initialMode);

  // Luôn lấy tên có dấu từ danh mục; không để mã môn/mã đề kỹ thuật lộ ra giao diện.
  const { subjectName, deckName } = useMemo(() => {
    return {
      subjectName: getCatalogSubjectName(manifest, subjectId),
      deckName: sessionDeckPaths.length > 1 ? 'Test tổng hợp' : getCatalogDeckName(manifest, subjectId, deckId, actualPath)
    };
  }, [manifest, actualPath, subjectId, deckId, sessionDeckPaths]);

  const rawQuestions = getQuestionsByDeckPath ? getQuestionsByDeckPath(actualPath) : null;
  const [activeQuestions, setActiveQuestions] = useState([]);
  
  // States
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [draftAnswers, setDraftAnswers] = useState({});
  const [flagged, setFlagged] = useState({});
  const [eliminations, setEliminations] = useState({});
  const [shuffledOptionsList, setShuffledOptionsList] = useState([]);
  const [attemptId, setAttemptId] = useState('');
  
  // Timer & Real time tracking
  const startTimeRef = useRef(Date.now());
  const deadlineAtRef = useRef(0);
  const initializedCacheKeyRef = useRef('');
  const submitQuizRef = useRef(null);
  const hasSubmittedRef = useRef(false);
  const exitCacheRef = useRef(null);
  const [timeLeft, setTimeLeft] = useState(0);

  // Touch gesture refs for Mobile / Tablet
  const touchStartXRef = useRef(null);
  const touchStartYRef = useRef(null);

  // Modals & Final state
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [quizFinished, setQuizFinished] = useState(false);
  const [score, setScore] = useState(0);

  const attemptCacheKey = useMemo(() => getAttemptCacheKey({
    userKey: user?.phone || user?.id || 'guest',
    deckPath: sessionDeckPaths.length > 1 ? sessionDeckPaths.join('|') : actualPath,
    mode,
    shuffle: isShuffleEnabled,
    limit: samplingKey
  }), [user?.phone, user?.id, actualPath, sessionDeckPaths, mode, isShuffleEnabled, samplingKey]);

  // Initialize questions with Shuffle & Limit settings
  useEffect(() => {
    if (!rawQuestions?.length || initializedCacheKeyRef.current === attemptCacheKey) return;

    const cached = readAttemptCache(attemptCacheKey);
    const questionMap = new Map(rawQuestions.map(question => [String(question.id), question]));
    const restoredQuestions = cached?.questionIds?.map(id => questionMap.get(String(id))).filter(Boolean) || [];
    const canRestore = restoredQuestions.length > 0 && restoredQuestions.length === cached?.questionIds?.length
      && (!cached.questionSignatures || restoredQuestions.every((question, index) =>
        questionResumeSignature(question) === cached.questionSignatures[index]));

    let pool;
    let options;
    if (canRestore) {
      pool = restoredQuestions;
      options = Array.isArray(cached.shuffledOptionsList) ? cached.shuffledOptionsList : [];
      setAnswers(cached.answers || {});
      setDraftAnswers(cached.draftAnswers || {});
      setFlagged(cached.flagged || {});
      setEliminations(cached.eliminations || {});
      setCurrentIndex(Math.min(Math.max(0, Number(cached.currentIndex) || 0), pool.length - 1));
      setAttemptId(cached.attemptId || createAttemptId());
      startTimeRef.current = Number(cached.startedAt) || Date.now();
      deadlineAtRef.current = Number(cached.deadlineAt) || (Date.now() + pool.length * 90 * 1000);
    } else {
      if (mergedSession) {
        pool = sampleMergedQuestions(rawQuestions, { paths: sessionDeckPaths, weights: sessionWeights, limit: questionLimit, shuffle: isShuffleEnabled });
      } else {
        pool = [...rawQuestions];
        if (isShuffleEnabled) pool = shuffleArray(pool);
        if (questionLimit === '30' && pool.length > 30) pool = pool.slice(0, 30);
      }
      options = pool.map(question => question.parsedOptions ? shuffleArray([...question.parsedOptions]) : []);
      setAnswers({});
      setDraftAnswers({});
      setFlagged({});
      setEliminations({});
      setCurrentIndex(0);
      setAttemptId(createAttemptId());
      startTimeRef.current = Date.now();
      deadlineAtRef.current = Date.now() + pool.length * 90 * 1000;
    }

    setActiveQuestions(pool);
    setShuffledOptionsList(options.length === pool.length
      ? options
      : pool.map(question => question.parsedOptions ? shuffleArray([...question.parsedOptions]) : []));
    setTimeLeft(mode === 'exam'
      ? Math.max(0, Math.ceil((deadlineAtRef.current - Date.now()) / 1000))
      : pool.length * 90);
    setQuizFinished(false);
    hasSubmittedRef.current = false;
    initializedCacheKeyRef.current = attemptCacheKey;
  }, [rawQuestions, attemptCacheKey, isShuffleEnabled, questionLimit, mode, mergedSession, sessionDeckPaths, sessionWeights]);

  useEffect(() => {
    if (!attemptId || !activeQuestions.length || quizFinished || initializedCacheKeyRef.current !== attemptCacheKey) return;
      writeAttemptCache(attemptCacheKey, {
        attemptId,
        questionIds: activeQuestions.map(question => String(question.id)),
        questionSignatures: activeQuestions.map(questionResumeSignature),
        shuffledOptionsList,
        answers,
        draftAnswers,
        flagged,
        eliminations,
        currentIndex,
        mode,
        startedAt: startTimeRef.current,
        deadlineAt: deadlineAtRef.current,
      });
  }, [attemptCacheKey, attemptId, activeQuestions, shuffledOptionsList, answers, draftAnswers, flagged, eliminations, currentIndex, mode, quizFinished]);

  useEffect(() => {
    if (!attemptId || !activeQuestions.length || quizFinished) {
      exitCacheRef.current = null;
      return;
    }
    exitCacheRef.current = {
      attemptId,
      questionIds: activeQuestions.map(question => String(question.id)),
      questionSignatures: activeQuestions.map(questionResumeSignature),
      shuffledOptionsList,
      answers,
      draftAnswers,
      flagged,
      eliminations,
      currentIndex,
      mode,
      startedAt: startTimeRef.current,
      deadlineAt: deadlineAtRef.current,
    };
  }, [attemptId, activeQuestions, shuffledOptionsList, answers, draftAnswers, flagged, eliminations, currentIndex, mode, quizFinished]);

  useEffect(() => {
    const discardQuizConversation = () => {
      if (hasSubmittedRef.current || !exitCacheRef.current) return;
      writeAttemptCache(attemptCacheKey, exitCacheRef.current);
    };
    window.addEventListener('pagehide', discardQuizConversation);
    const saveWhenHidden = () => { if (document.visibilityState === 'hidden') discardQuizConversation(); };
    document.addEventListener('visibilitychange', saveWhenHidden);
    return () => {
      window.removeEventListener('pagehide', discardQuizConversation);
      document.removeEventListener('visibilitychange', saveWhenHidden);
      discardQuizConversation();
    };
  }, [attemptCacheKey]);

  // Tải trước ảnh nhẹ của câu hiện tại và hai câu kế tiếp để chuyển câu tức thì.
  useEffect(() => {
    activeQuestions.slice(currentIndex, currentIndex + 3).forEach(question => {
      const { thumbnailUrl } = getQuestionImageUrls(question?.image || question?.imageUrl);
      if (!thumbnailUrl) return;
      const preloadImage = new Image();
      preloadImage.decoding = 'async';
      preloadImage.src = thumbnailUrl;
    });
  }, [activeQuestions, currentIndex]);

  // Exam Countdown Timer
  useEffect(() => {
    if (mode !== 'exam' || quizFinished || timeLeft <= 0) return undefined;
    const timer = setTimeout(() => {
      setTimeLeft(Math.max(0, Math.ceil((deadlineAtRef.current - Date.now()) / 1000)));
    }, 1000);
    return () => clearTimeout(timer);
  }, [mode, quizFinished, timeLeft]);

  useEffect(() => {
    if (mode === 'exam' && !quizFinished && timeLeft === 0 && activeQuestions.length > 0) {
      submitQuizRef.current?.();
    }
  }, [mode, quizFinished, timeLeft, activeQuestions.length]);

  // Keyboard navigation & Shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (isSubmitModalOpen || quizFinished) return;

      const targetTag = e.target?.tagName?.toUpperCase();
      if (targetTag === 'INPUT' || targetTag === 'TEXTAREA' || e.target?.isContentEditable) {
        return;
      }

      if (e.key === 'ArrowRight' || e.key === 'j') {
        handleNext();
      } else if (e.key === 'ArrowLeft' || e.key === 'k') {
        handlePrev();
      } else if (e.key === 'f' || e.key === 'F') {
        toggleFlag(currentIndex);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSubmitModalOpen, quizFinished, currentIndex, activeQuestions.length]);

  if (!activeQuestions || activeQuestions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] p-4 text-center">
        <div className="w-12 h-12 border-4 border-teal-600 border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-slate-500 font-medium">Đang tải nội dung bộ đề thi...</p>
        <button
          onClick={() => navigate(-1)}
          className="mt-4 text-teal-600 font-bold hover:underline"
        >
          Quay lại danh sách
        </button>
      </div>
    );
  }

  const currentQuestion = activeQuestions[currentIndex];
  const currentOptions = shuffledOptionsList[currentIndex] || [];
  const answeredCount = Object.values(answers).filter(value => Array.isArray(value)
    ? value.length > 0
    : value !== undefined && value !== null && String(value).trim() !== '').length;
  const flaggedCount = Object.keys(flagged).filter(k => flagged[k]).length;

  // Actions
  const handleSelectOption = (option) => {
    const isEssay = currentQuestion?.type === 'essay';
    if (mode === 'tutor' && !isEssay && answers[currentIndex] !== undefined) return;
    setAnswers(prev => {
      const isShortAnswer = currentQuestion?.type === 'short_answer' || currentQuestion?.type === 'fill_in_blank';
      if ((isEssay || (mode === 'exam' && isShortAnswer)) && option === '') {
        const next = { ...prev };
        delete next[currentIndex];
        return next;
      }
      return { ...prev, [currentIndex]: option };
    });
  };

  const toggleEliminate = (optIndex) => {
    setEliminations(prev => {
      const qElims = prev[currentIndex] || {};
      return {
        ...prev,
        [currentIndex]: {
          ...qElims,
          [optIndex]: !qElims[optIndex]
        }
      };
    });
  };

  const toggleFlag = (qIndex) => {
    setFlagged(prev => ({ ...prev, [qIndex]: !prev[qIndex] }));
  };

  const handlePrev = () => {
    if (currentIndex > 0) setCurrentIndex(currentIndex - 1);
  };

  const handleNext = () => {
    if (currentIndex < activeQuestions.length - 1) setCurrentIndex(currentIndex + 1);
  };

  // Vuốt chạm cảm ứng trái/phải trên màn hình Mobile & Tablet
  const handleTouchStart = (e) => {
    touchStartXRef.current = e.touches[0].clientX;
    touchStartYRef.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e) => {
    if (touchStartXRef.current === null || touchStartYRef.current === null) return;
    const deltaX = e.changedTouches[0].clientX - touchStartXRef.current;
    const deltaY = e.changedTouches[0].clientY - touchStartYRef.current;

    // Ngưỡng vuốt nhạy: > 45px và góc quét ngang chiếm ưu thế
    if (Math.abs(deltaX) > 45 && Math.abs(deltaX) > Math.abs(deltaY) * 1.2) {
      if (deltaX < 0) {
        handleNext();
      } else {
        handlePrev();
      }
    }
    touchStartXRef.current = null;
    touchStartYRef.current = null;
  };

  // Submit & Calculate Score
  const handleSubmitQuiz = () => {
    if (hasSubmittedRef.current) return;
    hasSubmittedRef.current = true;
    setIsSubmitModalOpen(false);
    const timeSpentSeconds = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
    let correctCount = 0;
    let gradedCount = 0;
    const mistakesToSave = [];
    const answeredQuestionIds = [];
    const perDeckProgress = {};
    activeQuestions.forEach((question, index) => {
      const questionDeckId = (question.deckPath || actualPath).split('/').slice(1).join('/');
      const stableId = getStableQuestionId(question, subjectId, questionDeckId);
      const evaluation = evaluateQuestionAnswer(question, answers[index]);
      const deckProgress = perDeckProgress[questionDeckId] ||= { score: 0, total: 0, timeSpentSeconds, date: new Date().toISOString(), completedAt: new Date().toISOString() };
      if (evaluation === QUESTION_EVALUATION.CORRECT) {
        correctCount++;
        gradedCount++;
        deckProgress.score++;
        deckProgress.total++;
        answeredQuestionIds.push(stableId);
      } else if (evaluation === QUESTION_EVALUATION.INCORRECT) {
        gradedCount++;
        deckProgress.total++;
        answeredQuestionIds.push(stableId);
        mistakesToSave.push({
          id: stableId, questionId: stableId, subjectId, deckId: questionDeckId,
          question: question.question, publicId: question.publicId || '',
          options: question.parsedOptions || (question.options ? (Array.isArray(question.options) ? question.options : String(question.options).split('|')) : []),
          userAnswer: answers[index], answer: question.answer, correctAnswer: question.answer,
          explanation: question.explanation || '', clinicalPearl: question.clinicalPearl || '',
          referenceBook: question.referenceBook || '', image: question.image || null,
          imageUrl: question.imageUrl || '', timestamp: new Date().toISOString()
        });
      }
    });
    setScore(correctCount);
    clearAttemptCache(attemptCacheKey);
    setQuizFinished(true);
    updateProgress(subjectId, deckId, correctCount, gradedCount, mistakesToSave,
      timeSpentSeconds, answeredQuestionIds, mergedSession ? perDeckProgress : null);
  };
  submitQuizRef.current = handleSubmitQuiz;

  const handleExitQuiz = () => {
    if (!hasSubmittedRef.current && exitCacheRef.current) {
      writeAttemptCache(attemptCacheKey, exitCacheRef.current);
    }
    navigate(-1);
  };

  const resetAttempt = (questions) => {
    setAnswers({});
    setDraftAnswers({});
    setFlagged({});
    setEliminations({});
    setCurrentIndex(0);
    setAttemptId(createAttemptId());
    setQuizFinished(false);
    hasSubmittedRef.current = false;
    setTimeLeft(questions.length * 90);
    startTimeRef.current = Date.now();
    deadlineAtRef.current = Date.now() + questions.length * 90 * 1000;
  };

  const handleRetakeAll = () => {
    resetAttempt(activeQuestions);
  };

  const handleRetakeMistakes = () => {
    const wrongList = activeQuestions.filter((q, idx) => {
      const userAns = answers[idx];
      return evaluateQuestionAnswer(q, userAns) === QUESTION_EVALUATION.INCORRECT;
    });

    if (wrongList.length === 0) return;

    setActiveQuestions(wrongList);
    const newOptions = wrongList.map(q => 
      q.parsedOptions ? shuffleArray([...q.parsedOptions]) : []
    );
    setShuffledOptionsList(newOptions);
    resetAttempt(wrongList);
  };

  if (quizFinished) {
    return (
      <ReviewPage
        questions={activeQuestions}
        answers={answers}
        flagged={flagged}
        score={score}
        subjectId={subjectId}
        deckId={deckId}
        deckName={deckName}
        onRetakeAll={handleRetakeAll}
        onRetakeMistakes={handleRetakeMistakes}
      />
    );
  }

  const formatTimer = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div 
      className="h-[100dvh] max-h-[100dvh] overflow-hidden bg-slate-50/80 dark:bg-[#060a14] text-slate-800 dark:text-slate-200 flex flex-col antialiased"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      
      {/* 1. Sleek Top Header Bar (Tên Môn Học & Tên Đề Thi Tiếng Việt Rõ Ràng) */}
      <div className="quiz-safe-header bg-white/85 dark:bg-[#0b1120]/85 backdrop-blur-xl border-b border-slate-200/60 dark:border-white/10 py-2.5 px-3 sm:px-8 flex items-center justify-between shrink-0 z-20 shadow-2xs">
        <div className="flex items-center space-x-2 sm:space-x-3 min-w-0 flex-1 mr-2">
          <button
            type="button"
            onClick={handleExitQuiz}
            className="p-2 sm:p-2.5 rounded-xl bg-slate-100/90 dark:bg-white/5 hover:bg-slate-200/80 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 transition-colors shrink-0 border border-slate-200/60 dark:border-white/5"
            title="Thoát phòng thi"
          >
            <ArrowLeft className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
          </button>
          
          <div className="min-w-0 flex flex-col sm:flex-row sm:items-center sm:space-x-2">
            <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider text-teal-700 dark:text-teal-300 bg-teal-500/10 dark:bg-teal-500/20 px-2 py-0.5 rounded-md border border-teal-500/20 w-fit truncate shrink-0 mb-0.5 sm:mb-0">
              {subjectName}
            </span>
            <span className="font-black text-xs sm:text-base text-slate-900 dark:text-white truncate" title={deckName}>
              {deckName}
            </span>
          </div>
        </div>

        {/* Khung Trạng Thái Chế Độ (Đã cố định từ lúc chọn đề) */}
        <div className="shrink-0">
          {mode === 'exam' ? (
            <div className="flex items-center space-x-1.5 bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30 px-2.5 sm:px-3.5 py-1.5 rounded-xl text-xs font-black shadow-xs">
              <Clock className="w-3.5 h-3.5 text-indigo-500 animate-pulse" />
              <span>{formatTimer(timeLeft)}</span>
            </div>
          ) : (
            <div className="flex items-center space-x-1.5 bg-teal-500/10 dark:bg-teal-500/20 text-teal-700 dark:text-teal-300 border border-teal-500/30 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-black">
              <BookOpen className="w-3.5 h-3.5 text-teal-500" />
              <span className="hidden sm:inline">Luyện tập</span>
            </div>
          )}
        </div>
      </div>

      {/* 2. Main Question Workstation (Hỗ trợ vuốt chạm trái phải) */}
      <main className="flex-1 min-h-0 w-full py-2 px-2 sm:px-6 lg:px-8 flex items-start lg:items-stretch justify-center overflow-y-auto custom-scrollbar pb-[calc(6rem+env(safe-area-inset-bottom))] sm:pb-20">
        <QuestionCard
          questionIndex={currentIndex}
          totalQuestions={activeQuestions.length}
          question={currentQuestion}
          options={currentOptions}
          selectedAnswer={answers[currentIndex]}
          draftAnswer={draftAnswers[currentIndex]}
          onDraftAnswer={value => setDraftAnswers(previous => ({ ...previous, [currentIndex]: value }))}
          mode={mode}
          eliminatedOptions={eliminations[currentIndex] || {}}
          onSelectOption={handleSelectOption}
          onToggleEliminate={toggleEliminate}
          onPrev={handlePrev}
          onNext={handleNext}
        />
      </main>

      {/* 3. Ergonomic Bottom Workbar (Thanh Điều Khiển Chống Tràn Nút) */}
      <QuizBottomBar
        currentIndex={currentIndex}
        totalQuestions={activeQuestions.length}
        answeredCount={answeredCount}
        userAnswers={answers}
        questions={activeQuestions}
        flaggedQuestions={flagged}
        mode={mode}
        onSelectQuestion={(idx) => setCurrentIndex(idx)}
        onPrev={handlePrev}
        onNext={handleNext}
        onToggleFlag={() => toggleFlag(currentIndex)}
        onToggleMode={(newMode) => setMode(newMode)}
        onSubmitQuiz={() => setIsSubmitModalOpen(true)}
        onExitQuiz={handleExitQuiz}
      />

      {/* 4. Submit Confirmation Modal */}
      <SubmitConfirmModal
        isOpen={isSubmitModalOpen}
        onClose={() => setIsSubmitModalOpen(false)}
        onConfirm={handleSubmitQuiz}
        totalQuestions={activeQuestions.length}
        answeredCount={answeredCount}
        flaggedCount={flaggedCount}
      />
    </div>
  );
}
