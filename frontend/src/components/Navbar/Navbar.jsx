import { useState } from 'react';
import { LogOut, Menu, ShoppingBag, User } from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';

import { useAuth } from '@/components/Auth/AuthContext';
import { useCart } from '@/components/Cart/CartContext';
import { Button } from '@/components/ui/button';
import { Sheet, SheetClose, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';

export default function Navbar() {
  const { user, isAuthenticated, loading, logout } = useAuth();
  const { count } = useCart();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  const links = [
    ['/', 'Home'],
    ['/shop', 'Shop'],
    ...(isAuthenticated ? [['/lessons', 'Lessons'], ['/updates', 'Updates']] : []),
    ...(user?.role === 'Admin' ? [['/admin', 'Admin']] : []),
  ];

  const handleLogout = () => {
    setOpen(false);
    logout();
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-stage/95 text-white backdrop-blur">
      <nav className="mx-auto flex h-18 max-w-6xl items-center gap-2 px-4 sm:px-6">
        <Link to="/" className="mr-auto flex items-center gap-3" aria-label="Aryan Music Academy, home">
          <img src="/assets/logo2-removed.png" alt="" className="h-14 w-auto" />
          <span className="hidden font-display text-lg leading-tight font-semibold sm:block">Music Academy</span>
        </Link>

        <div className="hidden items-center gap-1 md:flex">
          {links.map(([to, label]) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                cn('rounded-full px-4 py-2 text-sm font-semibold transition-colors', isActive ? 'bg-white/12 text-white' : 'text-white/70 hover:text-white')
              }
            >
              {label}
            </NavLink>
          ))}
        </div>

        <Link to="/cart" className="relative ml-1 grid size-10 place-items-center rounded-full hover:bg-white/10" aria-label={`Cart, ${count} items`}>
          <ShoppingBag className="size-5" />
          {count > 0 && (
            <span className="absolute top-0 right-0 grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-[11px] font-bold">{count}</span>
          )}
        </Link>

        <div className="hidden items-center gap-3 md:flex">
          {isAuthenticated ? (
            <>
              <span className="flex max-w-36 items-center gap-1.5 text-sm text-white/70">
                <User className="size-4 shrink-0" />
                <span className="truncate">{user.username}</span>
              </span>
              <Button variant="stage" size="sm" onClick={handleLogout}>
                <LogOut /> Log out
              </Button>
            </>
          ) : (
            !loading && (
              <Button asChild size="sm">
                <Link to="/login">Log in</Link>
              </Button>
            )
          )}
        </div>

        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger className="grid size-10 cursor-pointer place-items-center rounded-full hover:bg-white/10 md:hidden" aria-label="Open menu">
            <Menu className="size-6" />
          </SheetTrigger>
          <SheetContent title="Menu">
            <div className="flex flex-col gap-1">
              {links.map(([to, label]) => (
                <SheetClose asChild key={to}>
                  <NavLink
                    to={to}
                    end={to === '/'}
                    className={({ isActive }) => cn('rounded-xl px-4 py-3 font-semibold', isActive ? 'bg-primary/10 text-primary' : 'hover:bg-muted')}
                  >
                    {label}
                  </NavLink>
                </SheetClose>
              ))}
            </div>
            <div className="mt-auto grid gap-3 border-t pt-5">
              {isAuthenticated ? (
                <>
                  <p className="text-sm text-muted-foreground">Logged in as {user.username}</p>
                  <Button variant="outline" onClick={handleLogout}>
                    <LogOut /> Log out
                  </Button>
                </>
              ) : (
                <SheetClose asChild>
                  <Button asChild>
                    <Link to="/login">Log in or sign up</Link>
                  </Button>
                </SheetClose>
              )}
            </div>
          </SheetContent>
        </Sheet>
      </nav>
    </header>
  );
}
