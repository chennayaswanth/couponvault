import { useQuery } from '@tanstack/react-query'
import { Wallet, Clock, Store, Tag, ArrowRight, Zap, TrendingUp, 
         ShoppingBag, Star, ChevronRight, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import api from '../api/axios'
import useAuthStore from '../store/authStore'

const categoryColors = {
  food: 'badge-orange', shopping: 'badge-blue', electronics: 'badge-purple',
  fashion: 'badge-green', entertainment: 'badge-blue', travel: 'badge-green',
  grocery: 'badge-orange', other: 'badge-blue',
}

const brandInitial = (brand) => brand?.charAt(0).toUpperCase() || '?'

const brandColors = {
  swiggy: 'bg-orange-500', zomato: 'bg-red-500', amazon: 'bg-yellow-500',
  flipkart: 'bg-blue-500', myntra: 'bg-pink-500', bookmyshow: 'bg-red-600',
  default: 'bg-brand-500'
}

const getBrandColor = (brand) => brandColors[brand?.toLowerCase()] || brandColors.default

export default function Dashboard() {
  const { user } = useAuthStore()

  const { data: couponsData } = useQuery({
    queryKey: ['coupons'],
    queryFn: () => api.get('/coupons/').then(r => r.data),
  })

  const { data: expiringData } = useQuery({
    queryKey: ['expiring'],
    queryFn: () => api.get('/coupons/expiring/?days=7').then(r => r.data),
  })

  const { data: notifData } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api.get('/notifications/').then(r => r.data),
  })

  const { data: listingsData } = useQuery({
    queryKey: ['my-listings'],
    queryFn: () => api.get('/marketplace/listings/').then(r => r.data),
  })

  const coupons = couponsData?.coupons || []
  const expiring = expiringData?.coupons || []
  const unread = notifData?.unread_count || 0

  // Calculate insights
  const totalSavings = coupons.reduce((sum, c) => {
    if (c.discount_type === 'flat') return sum + parseFloat(c.discount_value)
    return sum + parseFloat(c.min_order_value || 0) * parseFloat(c.discount_value) / 100
  }, 0)

  const categoryCount = coupons.reduce((acc, c) => {
    acc[c.category] = (acc[c.category] || 0) + 1
    return acc
  }, {})
  const topCategory = Object.entries(categoryCount).sort((a, b) => b[1] - a[1])[0]

  const stats = [
    {
      label: 'Total Coupons',
      value: couponsData?.count || 0,
      icon: Tag,
      color: 'text-brand-400',
      bg: 'bg-brand-500/10',
      suffix: 'saved'
    },
    {
      label: 'Potential Savings',
      value: `₹${Math.round(totalSavings).toLocaleString('en-IN')}`,
      icon: TrendingUp,
      color: 'text-emerald-400',
      bg: 'bg-emerald-500/10',
      suffix: 'value'
    },
    {
      label: 'Expiring Soon',
      value: expiringData?.count || 0,
      icon: Clock,
      color: 'text-red-400',
      bg: 'bg-red-500/10',
      suffix: 'this week'
    },
    {
      label: 'Wallet Balance',
      value: `₹${parseFloat(user?.wallet_balance || 0).toFixed(2)}`,
      icon: Wallet,
      color: 'text-purple-400',
      bg: 'bg-purple-500/10',
      suffix: 'available'
    },
  ]

  const getGreeting = () => {
    const h = new Date().getHours()
    if (h < 12) return 'Good morning'
    if (h < 17) return 'Good afternoon'
    return 'Good evening'
  }

  return (
    <div>
      {/* Header */}
      <div className="flex items-start justify-between mb-8">
        <div>
          <h1 className="text-2xl font-semibold text-dark-50">
            {getGreeting()}, {user?.name?.split(' ')[0]} 👋
          </h1>
          <p className="text-sm text-dark-400 mt-1">
            Here's your coupon portfolio overview
          </p>
        </div>
        <div className="flex items-center gap-2">
          {unread > 0 && (
            <span className="badge badge-orange">
              <Zap size={10} /> {unread} alerts
            </span>
          )}
          <span className="badge badge-green">
            <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full"></span>
            Trust Score {user?.trust_score?.toFixed(1)}
          </span>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        {stats.map(({ label, value, icon: Icon, color, bg, suffix }) => (
          <div key={label} className="card">
            <div className="flex items-center justify-between mb-3">
              <div className={`w-9 h-9 ${bg} rounded-xl flex items-center justify-center`}>
                <Icon size={18} className={color} />
              </div>
              <span className="text-xs text-dark-600">{suffix}</span>
            </div>
            <p className="text-2xl font-semibold text-dark-50">{value}</p>
            <p className="text-xs text-dark-400 mt-0.5">{label}</p>
          </div>
        ))}
      </div>

      {/* Insights bar */}
      {coupons.length > 0 && (
        <div className="card mb-6 bg-gradient-to-r from-brand-500/10 to-purple-500/5 border-brand-500/20">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles size={15} className="text-brand-400" />
            <span className="text-sm font-medium text-dark-100">AI Insights</span>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <p className="text-xs text-dark-400 mb-1">Most coupons in</p>
              <p className="text-sm font-medium text-dark-100 capitalize">
                {topCategory ? `${topCategory[0]} (${topCategory[1]})` : 'N/A'}
              </p>
            </div>
            <div>
              <p className="text-xs text-dark-400 mb-1">Next expiry</p>
              <p className="text-sm font-medium text-dark-100">
                {expiring[0]
                  ? `${expiring[0].brand} in ${expiring[0].days_until_expiry}d`
                  : 'No urgent expiries'}
              </p>
            </div>
            <div>
              <p className="text-xs text-dark-400 mb-1">Resale potential</p>
              <p className="text-sm font-medium text-emerald-400">
                ₹{Math.round(totalSavings * 0.4).toLocaleString('en-IN')} est.
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-6 mb-6">
        {/* Expiring soon */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-dark-100 flex items-center gap-2">
              <Clock size={15} className="text-red-400" />
              Expiring this week
            </h2>
            <Link to="/wallet" className="text-xs text-brand-400 hover:text-brand-300 flex items-center gap-1">
              View all <ChevronRight size={12} />
            </Link>
          </div>

          {expiring.length === 0 ? (
            <div className="text-center py-8">
              <div className="w-10 h-10 bg-emerald-500/10 rounded-full flex items-center justify-center mx-auto mb-2">
                <Tag size={18} className="text-emerald-400" />
              </div>
              <p className="text-dark-300 text-sm font-medium">All good!</p>
              <p className="text-dark-600 text-xs mt-1">No coupons expiring this week</p>
            </div>
          ) : (
            <div className="space-y-2">
              {expiring.slice(0, 4).map((coupon) => (
                <div key={coupon.id} className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-dark-800 transition-colors">
                  <div className={`w-8 h-8 ${getBrandColor(coupon.brand)} rounded-lg flex items-center justify-center text-white text-xs font-bold flex-shrink-0`}>
                    {brandInitial(coupon.brand)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-dark-100 truncate">{coupon.brand}</p>
                    <p className="text-xs text-dark-500 font-mono">{coupon.code}</p>
                  </div>
                  <span className={`badge ${coupon.days_until_expiry <= 1 ? 'badge-red' : 'badge-orange'} flex-shrink-0`}>
                    {coupon.days_until_expiry === 0 ? 'Today!' : `${coupon.days_until_expiry}d`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent coupons */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-dark-100 flex items-center gap-2">
              <ShoppingBag size={15} className="text-brand-400" />
              Recent coupons
            </h2>
            <Link to="/wallet" className="text-xs text-brand-400 hover:text-brand-300 flex items-center gap-1">
              View all <ChevronRight size={12} />
            </Link>
          </div>

          {coupons.length === 0 ? (
            <div className="text-center py-8">
              <div className="w-10 h-10 bg-brand-500/10 rounded-full flex items-center justify-center mx-auto mb-2">
                <Tag size={18} className="text-brand-400" />
              </div>
              <p className="text-dark-300 text-sm font-medium">No coupons yet</p>
              <Link to="/wallet" className="text-xs text-brand-400 mt-1 inline-block hover:text-brand-300">
                Add your first coupon →
              </Link>
            </div>
          ) : (
            <div className="space-y-2">
              {coupons.slice(0, 4).map((coupon) => (
                <div key={coupon.id} className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-dark-800 transition-colors">
                  <div className={`w-8 h-8 ${getBrandColor(coupon.brand)} rounded-lg flex items-center justify-center text-white text-xs font-bold flex-shrink-0`}>
                    {brandInitial(coupon.brand)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-dark-100 truncate">{coupon.title}</p>
                    <p className="text-xs text-dark-500">{coupon.brand}</p>
                  </div>
                  <span className={`badge ${categoryColors[coupon.category] || 'badge-blue'} flex-shrink-0`}>
                    {coupon.discount_type === 'percent'
                      ? `${parseFloat(coupon.discount_value).toFixed(0)}% off`
                      : `₹${parseFloat(coupon.discount_value).toFixed(0)} off`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* OCR Hero Banner */}
      <div className="card border-brand-500/30 bg-gradient-to-r from-brand-500/10 via-dark-900 to-dark-900">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-brand-500/20 rounded-2xl flex items-center justify-center">
              <Zap size={22} className="text-brand-400" />
            </div>
            <div>
              <p className="font-semibold text-dark-50">AI Coupon Scanner</p>
              <p className="text-sm text-dark-400 mt-0.5">
                Drop any coupon screenshot — AI extracts code, brand & expiry instantly
              </p>
            </div>
          </div>
          <Link to="/wallet" className="btn-primary flex items-center gap-2 flex-shrink-0">
            Scan Now <ArrowRight size={15} />
          </Link>
        </div>
      </div>
    </div>
  )
}