import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Search, Plus, ThumbsUp, Shield, Clock, Loader2, 
         Tag, Sparkles, X } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../api/axios'

const CATEGORIES = ['all', 'food', 'shopping', 'electronics', 'fashion', 'entertainment', 'travel', 'grocery', 'other']

const categoryColors = {
  food: 'badge-orange', shopping: 'badge-blue', electronics: 'badge-purple',
  fashion: 'badge-green', entertainment: 'badge-blue', travel: 'badge-green',
  grocery: 'badge-orange', other: 'badge-blue',
}

const brandColors = {
  swiggy: 'bg-orange-500', zomato: 'bg-red-500', amazon: 'bg-yellow-500',
  flipkart: 'bg-blue-500', myntra: 'bg-pink-500', bookmyshow: 'bg-red-600',
  uber: 'bg-black', blinkit: 'bg-yellow-400', default: 'bg-brand-500'
}

const getBrandColor = (brand) => brandColors[brand?.toLowerCase()] || brandColors.default
const brandInitial = (brand) => brand?.charAt(0).toUpperCase() || '?'

const emptySubmit = {
  title: '', brand: '', code: '', description: '',
  category: 'other', discount_type: 'percent',
  discount_value: '', min_order_value: 0, expiry_date: '',
}

export default function Discover() {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('all')
  const [showSubmit, setShowSubmit] = useState(false)
  const [form, setForm] = useState(emptySubmit)
  const [submitting, setSubmitting] = useState(false)
  const [addingId, setAddingId] = useState(null)
  const qc = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['public-coupons', search, category],
    queryFn: () => {
      const params = new URLSearchParams()
      if (search) params.append('search', search)
      if (category !== 'all') params.append('category', category)
      return api.get(`/coupons/public/?${params}`).then(r => r.data)
    },
  })

  const handleAddToWallet = async (coupon) => {
    setAddingId(coupon.id)
    try {
      await api.post(`/coupons/public/${coupon.id}/add/`)
      toast.success(`${coupon.brand} coupon added to wallet!`)
      qc.invalidateQueries(['coupons'])
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to add coupon')
    } finally {
      setAddingId(null)
    }
  }

  const handleUpvote = async (coupon) => {
    try {
      await api.post(`/coupons/public/${coupon.id}/upvote/`)
      qc.invalidateQueries(['public-coupons'])
      toast.success('Upvoted!')
    } catch {
      toast.error('Failed to upvote')
    }
  }

  const handleSubmit = async () => {
    if (!form.brand || !form.code || !form.discount_value || !form.expiry_date) {
      toast.error('Please fill all required fields')
      return
    }
    setSubmitting(true)
    try {
      await api.post('/coupons/public/', {
        ...form,
        expiry_date: new Date(form.expiry_date).toISOString(),
      })
      toast.success('Coupon submitted! It will be verified shortly.')
      setShowSubmit(false)
      setForm(emptySubmit)
      qc.invalidateQueries(['public-coupons'])
    } catch (err) {
      toast.error(err.response?.data?.error || 'Submission failed')
    } finally {
      setSubmitting(false)
    }
  }

  const coupons = data?.coupons || []

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="page-header">Discover Coupons</h1>
          <p className="page-subheader">
            Community-verified coupons — find and add to your wallet instantly
          </p>
        </div>
        <button
          onClick={() => setShowSubmit(true)}
          className="btn-primary flex items-center gap-2"
        >
          <Plus size={16} /> Submit Coupon
        </button>
      </div>

      {/* Search bar */}
      <div className="relative mb-4">
        <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-dark-500" />
        <input
          className="input pl-11 text-base"
          placeholder="Search Swiggy, Amazon, Myntra..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        {search && (
          <button
            onClick={() => setSearch('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-dark-500 hover:text-dark-200"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {/* Category filters */}
      <div className="flex items-center gap-2 mb-6 flex-wrap">
        {CATEGORIES.map(cat => (
          <button
            key={cat}
            onClick={() => setCategory(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all capitalize ${
              category === cat
                ? 'bg-brand-500 text-white'
                : 'bg-dark-800 text-dark-400 hover:text-dark-100'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Stats bar */}
      <div className="card mb-6 bg-gradient-to-r from-brand-500/5 to-dark-900">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <Sparkles size={15} className="text-brand-400" />
            <span className="text-sm text-dark-300">
              <span className="text-brand-400 font-semibold">{data?.count || 0}</span> active coupons
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Shield size={15} className="text-emerald-400" />
            <span className="text-sm text-dark-300">Community verified</span>
          </div>
          <div className="flex items-center gap-2">
            <Tag size={15} className="text-blue-400" />
            <span className="text-sm text-dark-300">Free to add</span>
          </div>
        </div>
      </div>

      {/* Coupons grid */}
      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 size={24} className="animate-spin text-brand-500" />
        </div>
      ) : coupons.length === 0 ? (
        <div className="card text-center py-16">
          <Search size={40} className="text-dark-700 mx-auto mb-3" />
          <p className="text-dark-300 font-medium">No coupons found</p>
          <p className="text-dark-500 text-sm mt-1">
            Try a different search or{' '}
            <button
              onClick={() => setShowSubmit(true)}
              className="text-brand-400 hover:text-brand-300"
            >
              submit one
            </button>
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-4">
          {coupons.map((coupon) => (
            <div key={coupon.id} className="card hover:border-dark-700 transition-all">

              {/* Header */}
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2.5">
                  <div className={`w-10 h-10 ${getBrandColor(coupon.brand)} rounded-xl flex items-center justify-center text-white font-bold text-sm flex-shrink-0`}>
                    {brandInitial(coupon.brand)}
                  </div>
                  <div>
                    <p className="font-semibold text-dark-50 text-sm">{coupon.brand}</p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className={`badge ${categoryColors[coupon.category] || 'badge-blue'}`}>
                        {coupon.category}
                      </span>
                      {coupon.is_verified && (
                        <span className="badge badge-green">
                          <Shield size={9} /> verified
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Title and description */}
              <p className="text-sm font-medium text-dark-100 mb-1">{coupon.title}</p>
              {coupon.description && (
                <p className="text-xs text-dark-500 mb-3 line-clamp-2">{coupon.description}</p>
              )}

              {/* Code */}
              <div className="bg-dark-800 rounded-xl px-3 py-2.5 mb-3">
                <p className="text-xs text-dark-500 mb-0.5">Coupon code</p>
                <p className="font-mono text-sm font-semibold text-brand-300">{coupon.code}</p>
              </div>

              {/* Details row */}
              <div className="flex items-center justify-between text-xs mb-4">
                <span className="text-brand-400 font-semibold text-sm">
                  {coupon.discount_type === 'percent'
                    ? `${parseFloat(coupon.discount_value).toFixed(0)}% off`
                    : `₹${parseFloat(coupon.discount_value).toFixed(0)} off`}
                </span>
                <div className="flex items-center gap-1 text-dark-500">
                  <Clock size={11} />
                  <span className={coupon.days_until_expiry <= 3 ? 'text-red-400' : ''}>
                    {coupon.days_until_expiry}d left
                  </span>
                </div>
              </div>

              {/* Footer */}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleAddToWallet(coupon)}
                  disabled={addingId === coupon.id}
                  className="btn-primary flex-1 flex items-center justify-center gap-1.5 text-sm py-2"
                >
                  {addingId === coupon.id
                    ? <Loader2 size={14} className="animate-spin" />
                    : <Plus size={14} />}
                  Add to Wallet
                </button>
                <button
                  onClick={() => handleUpvote(coupon)}
                  className="btn-secondary flex items-center gap-1.5 text-sm py-2 px-3"
                >
                  <ThumbsUp size={13} />
                  {coupon.upvotes}
                </button>
              </div>

              {/* Times added */}
              {coupon.times_added > 0 && (
                <p className="text-xs text-dark-600 text-center mt-2">
                  Added by {coupon.times_added} user{coupon.times_added !== 1 ? 's' : ''}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Submit coupon modal */}
      {showSubmit && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-dark-900 border border-dark-700 rounded-2xl w-full max-w-lg p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-lg font-semibold text-dark-50">Submit a Coupon</h2>
                <p className="text-xs text-dark-400 mt-0.5">
                  Help the community — submit a coupon you know works
                </p>
              </div>
              <button
                onClick={() => { setShowSubmit(false); setForm(emptySubmit) }}
                className="text-dark-400 hover:text-dark-100"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Brand *</label>
                  <input className="input" placeholder="Swiggy"
                    value={form.brand} onChange={e => setForm({ ...form, brand: e.target.value })} />
                </div>
                <div>
                  <label className="label">Code *</label>
                  <input className="input font-mono uppercase" placeholder="SAVE20"
                    value={form.code}
                    onChange={e => setForm({ ...form, code: e.target.value.toUpperCase() })} />
                </div>
              </div>

              <div>
                <label className="label">Title *</label>
                <input className="input" placeholder="20% off on orders above ₹299"
                  value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
              </div>

              <div>
                <label className="label">Description</label>
                <input className="input" placeholder="Any additional details about this coupon"
                  value={form.description}
                  onChange={e => setForm({ ...form, description: e.target.value })} />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Discount type *</label>
                  <select className="input" value={form.discount_type}
                    onChange={e => setForm({ ...form, discount_type: e.target.value })}>
                    <option value="percent">Percentage</option>
                    <option value="flat">Flat amount</option>
                  </select>
                </div>
                <div>
                  <label className="label">Discount value *</label>
                  <input className="input" type="number" placeholder="20"
                    value={form.discount_value}
                    onChange={e => setForm({ ...form, discount_value: e.target.value })} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Category</label>
                  <select className="input capitalize" value={form.category}
                    onChange={e => setForm({ ...form, category: e.target.value })}>
                    {CATEGORIES.filter(c => c !== 'all').map(c => (
                      <option key={c} value={c} className="capitalize">{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Expiry date *</label>
                  <input className="input" type="date" value={form.expiry_date}
                    onChange={e => setForm({ ...form, expiry_date: e.target.value })} />
                </div>
              </div>

              <button
                onClick={handleSubmit}
                disabled={submitting}
                className="btn-primary w-full flex items-center justify-center gap-2"
              >
                {submitting
                  ? <><Loader2 size={16} className="animate-spin" /> Submitting...</>
                  : <><Plus size={16} /> Submit Coupon</>}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}