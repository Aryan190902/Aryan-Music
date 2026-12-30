import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { Toaster } from 'sonner';

import Login from './components/Auth/Login';
import Signup from './components/Auth/Signup';
import Cart from './components/Cart/Cart';
import { CartProvider } from './components/Cart/CartContext';
import RequireAuth from './components/common/RequireAuth';
import Footer from './components/Footer/Footer';
import Home from './components/Home/Home';
import Lesson from './components/Lesson/Lesson';
import ViewLesson from './components/Lesson/ViewLesson';
import Navbar from './components/Navbar/Navbar';
import Shop from './components/Shop/Shop';
import Update from './components/Update/Update';
import NotFound from './pages/NotFound';

// Admin screens load only when an admin opens them.
const Admin = lazy(() => import('./components/Admin/Admin'));
const AdminFeaturedVideo = lazy(() => import('./components/Admin/FeaturedVideo/AdminFeaturedVideo'));
const AdminLessons = lazy(() => import('./components/Admin/Lessons/Lessons'));
const AdminViewLesson = lazy(() => import('./components/Admin/Lessons/ViewLesson'));
const MusicStudio = lazy(() => import('./components/Admin/Music/MusicStudio'));
const UpdateRole = lazy(() => import('./components/Admin/Roles/UpdateRole'));
const UserList = lazy(() => import('./components/Admin/Roles/UserList'));
const AdminShop = lazy(() => import('./components/Admin/Shop/AdminShop'));
const AdminUpdate = lazy(() => import('./components/Admin/Update/AdminUpdate'));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

const lessonsGate = (page) => (
  <RequireAuth
    roles={['Admin', 'Student']}
    deniedMessage="Lessons are for enrolled students. If you have just been enrolled, log out and log in again."
  >
    {page}
  </RequireAuth>
);

export default function App() {
  return (
    <CartProvider>
      <BrowserRouter>
        <ScrollToTop />
        <div className="flex min-h-dvh flex-col">
          <Navbar />
          <main className="flex-1">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />
              <Route path="/shop" element={<Shop />} />
              <Route path="/cart" element={<Cart />} />
              <Route path="/lessons" element={lessonsGate(<Lesson />)} />
              <Route path="/lessons/:id" element={lessonsGate(<ViewLesson />)} />
              <Route
                path="/updates"
                element={
                  <RequireAuth>
                    <Update />
                  </RequireAuth>
                }
              />
              <Route
                path="/admin"
                element={
                  <RequireAuth roles={['Admin']} deniedMessage="Only admins can open this page.">
                    <Suspense fallback={null}>
                      <Outlet />
                    </Suspense>
                  </RequireAuth>
                }
              >
                <Route index element={<Admin />} />
                <Route path="update" element={<AdminUpdate />} />
                <Route path="shop" element={<AdminShop />} />
                <Route path="featured-video" element={<AdminFeaturedVideo />} />
                <Route path="update-role" element={<UserList />} />
                <Route path="update-role/:id" element={<UpdateRole />} />
                <Route path="lessons" element={<AdminLessons />} />
                <Route path="lessons/:id" element={<AdminViewLesson />} />
                <Route path="music" element={<MusicStudio />} />
              </Route>
              <Route path="*" element={<NotFound />} />
            </Routes>
          </main>
          <Footer />
        </div>
      </BrowserRouter>
      <Toaster position="top-center" richColors closeButton />
    </CartProvider>
  );
}
