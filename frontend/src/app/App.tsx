import { Training } from '../features/training/Training';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { SystemPage } from '../features/system/SystemPage';

export function App() {
  const location = useLocation();
  if (location.pathname === '/') return <Training />;
  return (
    <div className="app-shell">
      <header>
        <Link className="brand" to="/">
          FitnessBot
        </Link>
        <nav aria-label="主导航">
          <NavLink to="/" end>
            首页
          </NavLink>
          <NavLink to="/system">系统状态</NavLink>
        </nav>
      </header>
      <main>
        <Routes>
          <Route path="/system" element={<SystemPage />} />
          <Route
            path="*"
            element={
              <section>
                <h1>页面不存在</h1>
                <Link to="/">返回首页</Link>
              </section>
            }
          />
        </Routes>
      </main>
    </div>
  );
}
