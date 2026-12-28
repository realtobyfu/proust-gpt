import React, { lazy, Suspense, useEffect } from 'react';
import LandingPage from './LandingPage';
import { BrowserRouter, HashRouter, Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import { LanguageProvider } from './contexts/LanguageContext';
import { IS_DEMO } from './demo/flag';
import './i18n';

const ExplorePage = lazy(() => import('@explore-page'));
const AboutPage = lazy(() => import('./AboutPage'));
const ReadPage = lazy(() => import('./ReadPage'));

// GitHub Pages answers 404 for any address without a file behind it, so the
// demo keeps its place after a #, where reloading and sharing still work.
const Router = IS_DEMO ? HashRouter : BrowserRouter;

/** A new page starts at its top; going back keeps the browser's own place. */
const ScrollToTop: React.FC = () => {
    const { pathname } = useLocation();
    const type = useNavigationType();
    useEffect(() => {
        if (type !== 'POP') window.scrollTo(0, 0);
    }, [pathname, type]);
    return null;
};

const App: React.FC = () => {
    return (
        <LanguageProvider>
            <Router>
                <ScrollToTop />
                <Suspense fallback={null}>
                    <Routes>
                        <Route path="/" element={<LandingPage />} />
                        <Route path={IS_DEMO ? '/search' : '/chat'} element={<ExplorePage />} />
                        <Route path="/read" element={<ReadPage />} />
                        <Route path="/about" element={<AboutPage />} />
                        {IS_DEMO && <Route path="*" element={<Navigate to="/" replace />} />}
                    </Routes>
                </Suspense>
            </Router>
        </LanguageProvider>
    );
};

export default App;
