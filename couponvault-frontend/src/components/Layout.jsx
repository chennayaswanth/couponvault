import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { Tag, LayoutDashboard, Wallet, Store, Bell, LogOut, User, Compass } from 'lucide-react'
import useAuthStore from '../store/authStore'
import toast from 'react-hot-toast'

const navItems = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/wallet', icon: Wallet, label: 'My Wallet' },
  { to: '/marketplace', icon: Store, label: 'Marketplace' },
  { to: '/discover', icon: Compass, label: 'Discover' },
]

export default function Layout() {
  const { user, logout } = useAuthStore()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    toast.success('Logged out')
    navigate('/login')
  }

  return (
    <div className="min-h-screen bg-dark-950 flex">

      {/* Sidebar */}
      <aside className="w-60 bg-dark-900 border-r border-dark-800 flex flex-col fixed h-full">

        {/* Logo */}
        <div className="flex items-center gap-2.5 px-5 py-5 border-b border-dark-800">
          <div className="w-8 h-8 bg-brand-500 rounded-lg flex items-center justify-center">
            <Tag size={16} className="text-white" />
          </div>
          <span className="font-semibold text-dark-50">CouponVault</span>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? 'bg-brand-500/10 text-brand-400'
                    : 'text-dark-400 hover:text-dark-100 hover:bg-dark-800'
                }`
              }
            >
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>

        {/* User */}
        <div className="px-3 py-4 border-t border-dark-800 space-y-1">
          <button className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-dark-400 hover:text-dark-100 hover:bg-dark-800 transition-all w-full">
            <Bell size={18} />
            Notifications
          </button>
          <div className="flex items-center gap-3 px-3 py-2.5">
            <div className="w-7 h-7 bg-brand-500/20 rounded-full flex items-center justify-center">
              <User size={14} className="text-brand-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-dark-100 truncate">{user?.name}</p>
              <p className="text-xs text-dark-500 truncate">{user?.email}</p>
            </div>
            <button onClick={handleLogout} className="text-dark-500 hover:text-red-400 transition-colors">
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 ml-60 p-8 min-h-screen">
        <Outlet />
      </main>
    </div>
  )
}