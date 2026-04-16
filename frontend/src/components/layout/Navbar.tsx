import { useState } from 'react'
import { NavLink } from 'react-router-dom'

const navItems = [
  { path: '/', label: '公司列表' },
  { path: '/companies/comp_001', label: '公司详情' },
  { path: '/companies/comp_001/comparables', label: '可比公司' },
  { path: '/companies/comp_001/valuation', label: '估值分析' },
  { path: '/companies/comp_001/results', label: '估值结果' },
]

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <nav className="top-nav" role="navigation" aria-label="主导航">
      <NavLink to="/" className="logo" aria-label="M2-VAL 公司估值系统首页">📊 M2-VAL 公司估值系统</NavLink>
      <button
        className="hamburger"
        aria-label={menuOpen ? '关闭菜单' : '打开菜单'}
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen(o => !o)}
      >
        <span /><span /><span />
      </button>
      <div className={`nav-items${menuOpen ? ' open' : ''}`} role="menubar">
        {navItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === '/'}
            role="menuitem"
            className={({ isActive }) => isActive ? 'active' : ''}
            onClick={() => setMenuOpen(false)}
          >
            {item.label}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
