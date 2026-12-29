import { Link, NavLink, Route, Routes } from 'react-router-dom';
import { SystemPage } from '../features/system/SystemPage';

export function App() {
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
          <Route
            path="/"
            element={
              <section>
                <p className="eyebrow">FitnessBot</p>
                <h1>从这里开始</h1>
                <p>个人训练助手的基础工程已就绪。</p>
                <Link className="button-link" to="/system">
                  查看系统状态
                </Link>
              </section>
            }
          />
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
