import { useState, useRef } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Tag, Trash2, X, Loader2, ScanLine, Copy, Check,
         ShoppingBag, ArrowLeftRight, Gift, Wallet as WalletIcon,
         AlertTriangle, Sparkles } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../api/axios'

const CATEGORIES = ['food', 'shopping', 'electronics', 'fashion', 'entertainment', 'travel', 'grocery', 'other']

const categoryColors = {
  food: 'badge-orange', shopping: 'badge-blue', electronics: 'badge-purple',
  fashion: 'badge-green', entertainment: 'badge-blue', travel: 'badge-green',
  grocery: 'badge-orange', other: 'badge-blue',
}

const brandColors = {
  swiggy: 'bg-orange-500', zomato: 'bg-red-500', amazon: 'bg-yellow-500',
  flipkart: 'bg-blue-500', myntra: 'bg-pink-500', bookmyshow: 'bg-red-600',
  default: 'bg-brand-500'
}

const getBrandColor = (brand) => brandColors[brand?.toLowerCase()] || brandColors.default
const brandInitial = (brand) => brand?.charAt(0).toUpperCase() || '?'

const suggestPrice = (coupon) => {
  const value = parseFloat(coupon.discount_value || 0)
  const days = coupon.days_until_expiry || 30
  const isPercent = coupon.discount_type === 'percent'
  let baseValue = isPercent ? value * 2 : value * 0.5
  if (days <= 3) baseValue *= 0.3
  else if (days <= 7) baseValue *= 0.5
  else if (days <= 15) baseValue *= 0.7
  else baseValue *= 0.85
  return Math.max(Math.round(baseValue / 10) * 10, 10)
}

const validatePrice = (price, coupon) => {
  const suggested = suggestPrice(coupon)
  if (price < suggested * 0.3) return { valid: false, msg: `Price too low! Suggested ₹${suggested}. You'd be losing value.` }
  if (price > suggested * 2.5) return { valid: false, msg: `Price too high! Nobody will buy at this rate. Suggested ₹${suggested}.` }
  return { valid: true, msg: '' }
}

const emptyForm = {
  title: '', brand: '', code: '', description: '',
  category: 'other', discount_type: 'percent',
  discount_value: '', min_order_value: 0, expiry_date: '',
}

export default function Wallet() {
  const [showAdd, setShowAdd] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [filter, setFilter] = useState('all')
  const [copiedId, setCopiedId] = useState(null)
  const [scanning, setScanning] = useState(false)

  const [scanResult, setScanResult] = useState(null)
  const [scanStep, setScanStep] = useState(null)
  const [listingType, setListingType] = useState('sell')
  const [askingPrice, setAskingPrice] = useState('')
  const [swapFor, setSwapFor] = useState('')
  const [priceWarning, setPriceWarning] = useState('')
  const [savedCouponId, setSavedCouponId] = useState(null)

  const fileRef = useRef()
  const qc = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['coupons'],
    queryFn: () => api.get('/coupons/').then(r => r.data),
  })

  const addMutation = useMutation({
    mutationFn: (data) => api.post('/coupons/', data),
    onSuccess: () => qc.invalidateQueries(['coupons']),
    onError: (err) => {
      const errors = err.response?.data
      const first = errors ? Object.values(errors)[0] : 'Failed'
      toast.error(Array.isArray(first) ? first[0] : first)
    }
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/coupons/${id}/`),
    onSuccess: () => { qc.invalidateQueries(['coupons']); toast.success('Coupon removed') }
  })

  const handleScan = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    setScanning(true)
    const formData = new FormData()
    formData.append('image', file)
    try {
      const res = await api.post('/ai/scan/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      const { extracted } = res.data

      const brandLower = (extracted.brand || '').toLowerCase()
      let autoCategory = 'other'
      if (['swiggy', 'zomato', 'dominos', 'mcdonalds', 'kfc'].some(b => brandLower.includes(b))) autoCategory = 'food'
      else if (['amazon', 'flipkart', 'meesho', 'snapdeal'].some(b => brandLower.includes(b))) autoCategory = 'shopping'
      else if (['myntra', 'ajio', 'nykaa'].some(b => brandLower.includes(b))) autoCategory = 'fashion'
      else if (['bookmyshow', 'pvr', 'inox'].some(b => brandLower.includes(b))) autoCategory = 'entertainment'
      else if (['makemytrip', 'irctc', 'cleartrip', 'uber', 'ola'].some(b => brandLower.includes(b))) autoCategory = 'travel'
      else if (['bigbasket', 'blinkit', 'zepto', 'jiomart'].some(b => brandLower.includes(b))) autoCategory = 'grocery'
      else if (['samsung', 'apple', 'croma', 'vijay'].some(b => brandLower.includes(b))) autoCategory = 'electronics'

      const couponData = {
        title: `${extracted.brand || ''} ${extracted.discount || ''} Offer`.trim(),
        brand: extracted.brand || '',
        code: extracted.code || '',
        category: autoCategory,
        discount_type: extracted.discount?.includes('%') ? 'percent' : 'flat',
        discount_value: extracted.discount?.match(/\d+/)?.[0] || '0',
        min_order_value: 0,
        expiry_date: extracted.expiry_date ? extracted.expiry_date.split('T')[0] : '',
        description: '',
      }

      setScanResult(couponData)
      setScanStep('action')
      toast.success('Coupon scanned successfully!')
    } catch {
      toast.error('Scan failed. Try a clearer image.')
    } finally {
      setScanning(false)
      fileRef.current.value = ''
    }
  }

  const handleActionSelect = async (action) => {
    try {
      const res = await addMutation.mutateAsync({
        ...scanResult,
        expiry_date: scanResult.expiry_date
          ? new Date(scanResult.expiry_date).toISOString()
          : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      })
      setSavedCouponId(res.data.id)

      if (action === 'wallet') {
        toast.success('Coupon saved to wallet!')
        setScanStep(null)
        setScanResult(null)
        return
      }

      setListingType(action)
      const suggested = suggestPrice(scanResult)
      setAskingPrice(String(suggested))
      setScanStep(action)
    } catch {
      // error handled in mutation
    }
  }

  const handlePriceChange = (val) => {
    setAskingPrice(val)
    if (val && scanResult) {
      const { valid, msg } = validatePrice(parseFloat(val), scanResult)
      setPriceWarning(valid ? '' : msg)
    }
  }

  const handleCreateListing = async () => {
    try {
      let couponId = savedCouponId

      if (!couponId) {
        const res = await api.post('/coupons/', {
          ...scanResult,
          expiry_date: scanResult.expiry_date
            ? new Date(scanResult.expiry_date).toISOString()
            : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        })
        couponId = res.data.id
        setSavedCouponId(couponId)
        qc.invalidateQueries(['coupons'])
      }

      const originalValue = parseFloat(scanResult.discount_value) *
        (scanResult.discount_type === 'flat' ? 1 : 5)

      await api.post('/marketplace/listings/', {
        coupon_id: couponId,
        listing_type: listingType,
        asking_price: parseFloat(askingPrice) || suggestPrice(scanResult),
        original_value: originalValue || 100,
        swap_for: swapFor,
      })

      toast.success(`Coupon listed for ${listingType}!`)
      qc.invalidateQueries(['coupons'])
      setScanStep(null)
      setScanResult(null)
      setSavedCouponId(null)
    } catch (err) {
      const errData = err.response?.data
      if (JSON.stringify(errData)?.includes('unique')) {
        toast.error('This coupon code is already in your wallet!')
      } else {
        toast.error(errData?.error || JSON.stringify(errData) || 'Failed to list coupon')
      }
    }
  }

  const copyCode = (id, code) => {
    navigator.clipboard.writeText(code)
    setCopiedId(id)
    toast.success('Code copied!')
    setTimeout(() => setCopiedId(null), 2000)
  }

  const coupons = data?.coupons || []
  const filtered = filter === 'all' ? coupons : coupons.filter(c => c.category === filter)

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="page-header">My Wallet</h1>
          <p className="page-subheader">{data?.count || 0} coupons saved</p>
        </div>
        <div className="flex items-center gap-3">
          <input type="file" ref={fileRef} accept="image/*" className="hidden" onChange={handleScan} />
          <button onClick={() => fileRef.current.click()} className="btn-secondary flex items-center gap-2" disabled={scanning}>
            {scanning ? <Loader2 size={16} className="animate-spin" /> : <ScanLine size={16} />}
            {scanning ? 'Scanning...' : 'Scan Coupon'}
          </button>
          <button onClick={() => setShowAdd(true)} className="btn-primary flex items-center gap-2">
            <Plus size={16} /> Add Coupon
          </button>
        </div>
      </div>

      {/* Category filter */}
      <div className="flex items-center gap-2 mb-6 flex-wrap">
        {['all', ...CATEGORIES].map(cat => (
          <button key={cat} onClick={() => setFilter(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all capitalize ${
              filter === cat ? 'bg-brand-500 text-white' : 'bg-dark-800 text-dark-400 hover:text-dark-100'
            }`}>
            {cat}
          </button>
        ))}
      </div>

      {/* Coupons grid */}
      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 size={24} className="animate-spin text-brand-500" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card text-center py-16">
          <Tag size={40} className="text-dark-700 mx-auto mb-3" />
          <p className="text-dark-300 font-medium">No coupons found</p>
          <p className="text-dark-500 text-sm mt-1">Add your first coupon or scan a screenshot</p>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-4">
          {filtered.map((coupon) => (
            <div key={coupon.id} className="card hover:border-dark-700 transition-all group">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2.5">
                  <div className={`w-9 h-9 ${getBrandColor(coupon.brand)} rounded-xl flex items-center justify-center text-white text-sm font-bold flex-shrink-0`}>
                    {brandInitial(coupon.brand)}
                  </div>
                  <div>
                    <p className="font-semibold text-dark-50 text-sm">{coupon.brand}</p>
                    <span className={`badge ${categoryColors[coupon.category] || 'badge-blue'} mt-0.5`}>
                      {coupon.category}
                    </span>
                  </div>
                </div>
                <button onClick={() => deleteMutation.mutate(coupon.id)}
                  className="opacity-0 group-hover:opacity-100 text-dark-600 hover:text-red-400 transition-all">
                  <Trash2 size={15} />
                </button>
              </div>

              <div onClick={() => copyCode(coupon.id, coupon.code)}
                className="flex items-center justify-between bg-dark-800 rounded-xl px-3 py-2.5 mb-3 cursor-pointer hover:bg-dark-700 transition-colors">
                <span className="font-mono text-sm font-medium text-brand-300">{coupon.code}</span>
                {copiedId === coupon.id
                  ? <Check size={14} className="text-emerald-400" />
                  : <Copy size={14} className="text-dark-500" />}
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-brand-400 font-semibold text-sm">
                  {coupon.discount_type === 'percent'
                    ? `${parseFloat(coupon.discount_value).toFixed(0)}% off`
                    : `₹${parseFloat(coupon.discount_value).toFixed(0)} off`}
                </span>
                <span className={coupon.is_expired ? 'text-red-400' : coupon.days_until_expiry <= 3 ? 'text-orange-400' : 'text-dark-500'}>
                  {coupon.is_expired ? 'Expired' : `${coupon.days_until_expiry}d left`}
                </span>
              </div>

              {coupon.status === 'listed' && (
                <div className="mt-2 pt-2 border-t border-dark-800">
                  <span className="badge badge-green text-xs">Listed on marketplace</span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* POST-SCAN MODAL */}
      {scanStep && scanResult && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-dark-900 border border-dark-700 rounded-2xl w-full max-w-md p-6">

            {/* Scanned coupon preview */}
            <div className="bg-dark-800 rounded-xl p-4 mb-5">
              <div className="flex items-center gap-3 mb-2">
                <div className={`w-10 h-10 ${getBrandColor(scanResult.brand)} rounded-xl flex items-center justify-center text-white font-bold`}>
                  {brandInitial(scanResult.brand)}
                </div>
                <div>
                  <p className="font-semibold text-dark-50">{scanResult.brand}</p>
                  <p className="text-xs text-dark-400 font-mono">{scanResult.code}</p>
                </div>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-brand-400 font-semibold">
                  {scanResult.discount_type === 'percent'
                    ? `${scanResult.discount_value}% off`
                    : `₹${scanResult.discount_value} off`}
                </span>
                <span className="text-dark-400">
                  Expires: {scanResult.expiry_date || 'Unknown'}
                </span>
              </div>
            </div>

            {/* Step: Choose action */}
            {scanStep === 'action' && (
              <>
                <h2 className="text-lg font-semibold text-dark-50 mb-1">What do you want to do?</h2>
                <p className="text-sm text-dark-400 mb-4">Review and correct the details first</p>

                {/* Category correction */}
                <div className="mb-4">
                  <label className="label">
                    Category
                    <span className="text-dark-500 font-normal ml-1">(AI suggested — correct if wrong)</span>
                  </label>
                  <select
                    className="input capitalize"
                    value={scanResult.category}
                    onChange={e => setScanResult({ ...scanResult, category: e.target.value })}
                  >
                    {CATEGORIES.map(c => (
                      <option key={c} value={c} className="capitalize">{c}</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <button onClick={() => handleActionSelect('wallet')}
                    className="flex flex-col items-center gap-2 p-4 bg-dark-800 hover:bg-dark-700 rounded-xl transition-all border border-dark-700 hover:border-brand-500/50">
                    <WalletIcon size={22} className="text-brand-400" />
                    <span className="text-sm font-medium text-dark-100">Save to Wallet</span>
                    <span className="text-xs text-dark-500">Use it yourself</span>
                  </button>
                  <button onClick={() => handleActionSelect('sell')}
                    className="flex flex-col items-center gap-2 p-4 bg-dark-800 hover:bg-dark-700 rounded-xl transition-all border border-dark-700 hover:border-emerald-500/50">
                    <ShoppingBag size={22} className="text-emerald-400" />
                    <span className="text-sm font-medium text-dark-100">Sell It</span>
                    <span className="text-xs text-dark-500">Earn money</span>
                  </button>
                  <button onClick={() => handleActionSelect('swap')}
                    className="flex flex-col items-center gap-2 p-4 bg-dark-800 hover:bg-dark-700 rounded-xl transition-all border border-dark-700 hover:border-blue-500/50">
                    <ArrowLeftRight size={22} className="text-blue-400" />
                    <span className="text-sm font-medium text-dark-100">Swap It</span>
                    <span className="text-xs text-dark-500">Trade for another</span>
                  </button>
                  <button onClick={() => handleActionSelect('gift')}
                    className="flex flex-col items-center gap-2 p-4 bg-dark-800 hover:bg-dark-700 rounded-xl transition-all border border-dark-700 hover:border-purple-500/50">
                    <Gift size={22} className="text-purple-400" />
                    <span className="text-sm font-medium text-dark-100">Gift It</span>
                    <span className="text-xs text-dark-500">Send to a friend</span>
                  </button>
                </div>
                <button onClick={() => { setScanStep(null); setScanResult(null) }}
                  className="btn-ghost w-full mt-3 text-dark-400">
                  Cancel
                </button>
              </>
            )}

            {/* Step: Sell flow */}
            {scanStep === 'sell' && (
              <>
                <div className="flex items-center gap-2 mb-4">
                  <button onClick={() => setScanStep('action')} className="text-dark-400 hover:text-dark-100">←</button>
                  <h2 className="text-lg font-semibold text-dark-50">Set your price</h2>
                </div>

                <div className="bg-brand-500/10 border border-brand-500/20 rounded-xl p-3 mb-4">
                  <div className="flex items-center gap-2 mb-1">
                    <Sparkles size={14} className="text-brand-400" />
                    <span className="text-xs font-medium text-brand-400">AI Price Suggestion</span>
                  </div>
                  <p className="text-sm text-dark-200">
                    Based on brand, discount value and expiry, we suggest{' '}
                    <span className="text-brand-400 font-semibold">₹{suggestPrice(scanResult)}</span>
                  </p>
                </div>

                <div className="mb-4">
                  <label className="label">Your asking price (₹)</label>
                  <input
                    className="input text-lg font-semibold"
                    type="number"
                    placeholder={suggestPrice(scanResult)}
                    value={askingPrice}
                    onChange={e => handlePriceChange(e.target.value)}
                  />
                  {priceWarning && (
                    <div className="flex items-start gap-2 mt-2 text-orange-400 text-xs">
                      <AlertTriangle size={13} className="flex-shrink-0 mt-0.5" />
                      {priceWarning}
                    </div>
                  )}
                </div>

                <button onClick={handleCreateListing} className="btn-primary w-full flex items-center justify-center gap-2">
                  <ShoppingBag size={16} /> List for Sale
                </button>
              </>
            )}

            {/* Step: Swap flow */}
            {scanStep === 'swap' && (
              <>
                <div className="flex items-center gap-2 mb-4">
                  <button onClick={() => setScanStep('action')} className="text-dark-400 hover:text-dark-100">←</button>
                  <h2 className="text-lg font-semibold text-dark-50">What do you want in return?</h2>
                </div>
                <div className="mb-4">
                  <label className="label">I want (brand or category)</label>
                  <input className="input" placeholder="e.g. Zomato, Amazon, Fashion coupons"
                    value={swapFor} onChange={e => setSwapFor(e.target.value)} />
                </div>
                <button onClick={handleCreateListing} className="btn-primary w-full flex items-center justify-center gap-2">
                  <ArrowLeftRight size={16} /> List for Swap
                </button>
              </>
            )}

            {/* Step: Gift flow */}
            {scanStep === 'gift' && (
              <>
                <div className="flex items-center gap-2 mb-4">
                  <button onClick={() => setScanStep('action')} className="text-dark-400 hover:text-dark-100">←</button>
                  <h2 className="text-lg font-semibold text-dark-50">Gift this coupon</h2>
                </div>
                <div className="bg-purple-500/10 border border-purple-500/20 rounded-xl p-3 mb-4">
                  <p className="text-sm text-dark-300">This coupon will be listed as a free gift on the marketplace. Anyone can claim it.</p>
                </div>
                <button onClick={handleCreateListing} className="btn-primary w-full flex items-center justify-center gap-2">
                  <Gift size={16} /> List as Gift
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Add coupon modal */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-dark-900 border border-dark-700 rounded-2xl w-full max-w-lg p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-semibold text-dark-50">Add Coupon</h2>
              <button onClick={() => { setShowAdd(false); setForm(emptyForm) }} className="text-dark-400 hover:text-dark-100">
                <X size={20} />
              </button>
            </div>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Brand</label>
                  <input className="input" placeholder="Swiggy" value={form.brand}
                    onChange={e => setForm({ ...form, brand: e.target.value })} />
                </div>
                <div>
                  <label className="label">Code</label>
                  <input className="input font-mono uppercase" placeholder="SAVE20" value={form.code}
                    onChange={e => setForm({ ...form, code: e.target.value.toUpperCase() })} />
                </div>
              </div>
              <div>
                <label className="label">Title</label>
                <input className="input" placeholder="20% off on orders above ₹299" value={form.title}
                  onChange={e => setForm({ ...form, title: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Discount type</label>
                  <select className="input" value={form.discount_type}
                    onChange={e => setForm({ ...form, discount_type: e.target.value })}>
                    <option value="percent">Percentage</option>
                    <option value="flat">Flat amount</option>
                  </select>
                </div>
                <div>
                  <label className="label">Discount value</label>
                  <input className="input" type="number" placeholder="20" value={form.discount_value}
                    onChange={e => setForm({ ...form, discount_value: e.target.value })} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Category</label>
                  <select className="input capitalize" value={form.category}
                    onChange={e => setForm({ ...form, category: e.target.value })}>
                    {CATEGORIES.map(c => <option key={c} value={c} className="capitalize">{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Expiry date</label>
                  <input className="input" type="date" value={form.expiry_date}
                    onChange={e => setForm({ ...form, expiry_date: e.target.value })} />
                </div>
              </div>
              <button
                onClick={() => addMutation.mutate({
                  ...form,
                  expiry_date: new Date(form.expiry_date).toISOString(),
                }, {
                  onSuccess: () => { toast.success('Coupon added!'); setShowAdd(false); setForm(emptyForm) }
                })}
                className="btn-primary w-full flex items-center justify-center gap-2"
                disabled={addMutation.isPending}>
                {addMutation.isPending ? <><Loader2 size={16} className="animate-spin" /> Saving...</> : 'Save Coupon'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}