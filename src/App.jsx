import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { Suspense, lazy } from 'react';
import { getSessionDeckPaths, mergeSessionQuestions } from './utils/quizSession';
const HomePage = lazy(() => import('./pages/HomePage'));
const KnowledgeGraphPage = lazy(() => import('./pages/KnowledgeGraphPage'));
const CategoryPage = lazy(() => import('./pages/CategoryPage'));
const DeckSelectionPage = lazy(() => import('./pages/DeckSelectionPage'));
const QuizPage = lazy(() => import('./pages/QuizPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const MainLayout = lazy(() => import('./layouts/MainLayout'));
const MistakesNotebookPage = lazy(() => import('./pages/MistakesNotebookPage'));
const LabValuesPage = lazy(() => import('./pages/LabValuesPage'));
const LibraryPage = lazy(() => import('./pages/LibraryPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));
const PrivacyPolicyPage = lazy(() => import('./pages/PrivacyPolicyPage'));
const ThankYouPage = lazy(() => import('./pages/ThankYouPage'));
const AdminContentPage = lazy(() => import('./pages/AdminContentPage'));
const AdminIssuesPage = lazy(() => import('./pages/AdminIssuesPage'));
const AdminLabValuesPage = lazy(() => import('./pages/AdminLabValuesPage'));
import AuthModalGuard from './components/Auth/AuthModalGuard';
import AuthGuard from './components/Auth/AuthGuard';
import AdminGuard from './components/Auth/AdminGuard';
import AppErrorBoundary from './components/Common/AppErrorBoundary';
import NetworkStatusBanner from './components/Common/NetworkStatusBanner';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { fetchManifest, fetchDeckQuestions } from './services/quizApi';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { safelyDecodeURIComponent } from '../shared/routePath.js';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 30, // 30s cache
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

// Wrapper component để fetch và cache manifest siêu tốc và luôn đồng bộ dữ liệu thật từ Sheet
function AppDataWrapper({ children }) {
  const { data: manifest, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['manifest'],
    queryFn: async () => {
      const data = await fetchManifest();
      if (!data || !Array.isArray(data.subjects) || data.subjects.length === 0) {
        throw new Error("Không tìm thấy danh sách môn học từ Google Sheet. Vui lòng kiểm tra lại dữ liệu!");
      }
      return data;
    },
    // Giá có thể được đổi từ Sheet trong lúc trang đang mở. Luôn kiểm tra lại
    // khi route/tab hoạt động để giao diện khóa theo trạng thái mới nhất.
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    retry: 2,
  });

  if (isLoading) {
    return (
      <div className="flex flex-col justify-center items-center h-screen bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200">
        <div className="w-12 h-12 border-4 border-teal-500 border-t-transparent rounded-full animate-spin mb-4"></div>
        <p className="text-base font-bold text-teal-600 dark:text-teal-400">Đang tải dữ liệu câu hỏi, Sinh viên đợi xíu nha...</p>
        <p className="text-xs text-slate-400 mt-1">Vui lòng chờ trong giây lát</p>
      </div>
    );
  }

  if (isError) return (
    <div className="flex flex-col justify-center items-center h-screen text-center p-6 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200">
      <div className="text-rose-500 mb-4 font-bold text-lg">{error?.message || "Không thể tải danh sách môn học từ Google Apps Script."}</div>
      <button 
        onClick={() => refetch()}
        className="px-6 py-3 bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold rounded-xl shadow-md transition-colors"
      >
        Thử lại ngay
      </button>
    </div>
  );

  return children(manifest);
}

// Wrapper cho QuizPage để fetch dữ liệu từ form
function QuizDataLoader({ _manifest }) {
  const location = useLocation();
  const rawPath = location.pathname.replace(/^\/quiz\/?/, '');
  const deckPath = safelyDecodeURIComponent(rawPath);
  let deckPaths;
  let sessionError;
  try { deckPaths = getSessionDeckPaths(deckPath, location.search); }
  catch (error) { deckPaths = []; sessionError = error; }
  const deckRevision = (_manifest?.subjects || [])
    .flatMap(subject => subject.decks || [])
    .find(deck => String(deck.path || '').toLowerCase() === deckPath.toLowerCase())
    ?.revision || _manifest?.revision || 0;

  const { data: questions, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['deck', deckPath, deckRevision, deckPaths, _manifest?.revision],
    queryFn: async () => {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000 * Math.max(1, Math.ceil(deckPaths.length / 4)));

      try {
        const groups = [];
        for (let index = 0; index < deckPaths.length; index += 4) {
          groups.push(...await Promise.all(deckPaths.slice(index, index + 4).map(path =>
            fetchDeckQuestions(path, controller.signal, (_manifest?.subjects || [])
              .flatMap(subject => subject.decks || []).find(deck => deck.path === path)?.revision || deckRevision).then(items =>
              items.map(item => ({ ...item, deckPath: path }))
            )
          )));
        }
        const data = mergeSessionQuestions(groups);
        clearTimeout(timeoutId);
        return data;
      } catch (err) {
        clearTimeout(timeoutId);
        if (err.name === 'AbortError') {
          throw new Error("Máy chủ Google đang quá tải, phản hồi quá lâu (vượt quá 15s). Vui lòng thử lại!");
        }
        throw err;
      }
    },
    enabled: !!deckPath && !sessionError,
    staleTime: 0,
    refetchOnMount: 'always',
  });

  const getQuestionsByDeckPath = () => questions;

  if (isLoading) return (
    <div className="flex flex-col justify-center items-center h-screen bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200">
      <div className="w-10 h-10 border-4 border-teal-500 border-t-transparent rounded-full animate-spin mb-3"></div>
      <p className="text-sm font-semibold opacity-70">Đang tải câu hỏi ca lâm sàng...</p>
    </div>
  );

  if (isError || sessionError) return (
    <div className="flex flex-col justify-center items-center h-screen text-center p-6 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200">
      <div className="text-rose-500 mb-4 font-bold text-lg">{sessionError?.message || error?.message || "Không thể tải nội dung bộ đề. Lỗi mạng hoặc Google phản hồi chậm."}</div>
      <button 
        onClick={() => refetch()}
        className="px-6 py-3 bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold rounded-xl shadow-md transition-colors"
      >
        Tải lại Đề thi
      </button>
    </div>
  );

  if (Array.isArray(questions) && questions.length === 0) return (
    <div className="flex h-screen flex-col items-center justify-center bg-slate-50 p-6 text-center text-slate-800 dark:bg-slate-900 dark:text-slate-200">
      <div className="mb-2 text-lg font-bold">Bộ đề này chưa có câu hỏi</div>
      <p className="mb-5 max-w-md text-sm text-slate-500">Nội dung có thể đang được cập nhật. Bạn hãy quay lại danh sách hoặc thử tải lại.</p>
      <div className="flex flex-wrap justify-center gap-3">
        <button onClick={() => window.history.back()} className="rounded-xl bg-slate-200 px-5 py-2.5 font-bold text-slate-700 dark:bg-white/10 dark:text-slate-200">Quay lại</button>
        <button onClick={() => refetch()} className="rounded-xl bg-teal-500 px-5 py-2.5 font-bold text-slate-950">Tải lại</button>
      </div>
    </div>
  );

  return <QuizPage key={JSON.stringify([deckPaths, location.search])} getQuestionsByDeckPath={getQuestionsByDeckPath} manifest={_manifest} />;
}

export default function App() {
  return (
    <AppErrorBoundary>
      <NetworkStatusBanner />
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <AuthProvider>
            <Router>
              <Suspense fallback={<div className="flex flex-col justify-center items-center h-screen bg-white dark:bg-navy-900"><div className="w-10 h-10 border-4 border-teal-500 border-t-transparent rounded-full animate-spin"></div></div>}>
                <Routes>
                  {/* Trang Đăng nhập */}
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
                  <Route path="/thank-you" element={<ThankYouPage />} />

                  {/* Lab pages — independent of quiz manifest */}
                  <Route element={<MainLayout />}>
                    <Route path="/lab-values" element={<LabValuesPage />} />
                    <Route path="/admin/lab-values" element={<AdminGuard><AdminLabValuesPage /></AdminGuard>} />
                  </Route>

                  {/* Layout chính — duyệt tự do, không cần đăng nhập */}
                  <Route
                    element={
                      <AppDataWrapper>
                        {(manifest) => <MainLayout manifest={manifest} />}
                      </AppDataWrapper>
                    }
                  >
                    {/* TRANG CÔNG KHAI — xem tự do */}
                    <Route path="/" element={<HomePage />} />
                    <Route path="/graph" element={<KnowledgeGraphPage />} />

                    {/* TRANG CẦN ĐĂNG NHẬP — hiện popup nếu chưa login */}
                    <Route path="/category/:id" element={<AuthModalGuard message="Đăng nhập để xem chuyên khoa và bắt đầu luyện đề."><CategoryPage /></AuthModalGuard>} />
                    <Route path="/subject/:id" element={<AuthModalGuard message="Đăng nhập để xem bộ đề và bắt đầu làm bài."><DeckSelectionPage /></AuthModalGuard>} />
                    <Route path="/library" element={<AuthModalGuard message="Đăng nhập để truy cập Kho Sách & Slide Y Khoa."><LibraryPage /></AuthModalGuard>} />
                    <Route path="/mistakes" element={<AuthModalGuard message="Đăng nhập để xem Sổ tay câu sai cá nhân."><MistakesNotebookPage /></AuthModalGuard>} />
                    <Route path="/profile" element={<AuthModalGuard message="Đăng nhập để xem Hồ sơ cá nhân."><ProfilePage /></AuthModalGuard>} />
                    <Route path="/admin/content" element={<AdminGuard><AdminContentPage /></AdminGuard>} />
                    <Route path="/admin/issues" element={<AdminGuard><AdminIssuesPage /></AdminGuard>} />
                  </Route>

                  {/* Phòng thi Quiz (Toàn màn hình) — bắt buộc đăng nhập */}
                  <Route
                    path="/quiz/*"
                    element={
                      <AuthGuard>
                        <AppDataWrapper>
                          {(manifest) => <QuizDataLoader _manifest={manifest} />}
                        </AppDataWrapper>
                      </AuthGuard>
                    }
                  />

                  {/* 404 */}
                  <Route path="*" element={<NotFoundPage />} />
                </Routes>
              </Suspense>
            </Router>
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </AppErrorBoundary>
  );
}
