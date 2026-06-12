import { useQuery } from '@tanstack/react-query'
import { Store, Tag, Star, Zap, Search, Filter, Loader2 } from 'lucide-react'
import { useState } from 'react'
import api from '../api/axios'
import toast from 'react-hot-toast'

export default function Marketplace() {
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')

  const { data, isLoading } = useQuery({
    queryKey: ['listings'],
    queryFn: () => api.get('/marketplace/listings/').then(r => r.data),
  })

  const { data: flashData } = useQuery({
    queryKey: ['flash'],
    queryFn: () => api.get('/marketplace/listings/flash/').then(r => r.data),
  })

  const listings = (data?.listings || []).filter(l => {
    const matchSearch = search === '' ||
      l.coupon?.brand?.toLowerCase().includes(search.toLowerCase()) ||
      l.coupon?.code?.toLowerCase().includes(search.toLowerCase())
    const matchFilter = filter === 'all' || l.listing_type === filter
    return matchSearch && matchFilter
  })

  const flashListings = flashData?.listings || []

  const handleBuy = async (listing) => {
    try {
      await api.post('/marketplace/transactions/', { listing_id: listing.id })
      toast.success('Coupon purchased!')
    } catch (err) {
      toast.error(err.response?.data?.error || 'Purchase failed')
    }
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="page-header">Marketplace</h1>
        <p className="page-subheader">Buy, sell and swap coupons with other users</p>
      </div>

      {/* Flash deals */}
      {flashListings.length > 0 && (
        <div className="card mb-6 border-brand-500/30 bg-brand-500/5">
          <div className="flex items-center gap-2 mb-4">
            <Zap size={16} className="text-brand-400" />
            <h2 className="font-semibold text-dark-100">Flash Deals</h2>
            <span className="badge badge-orange ml-1">Expiring in 24h</span>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {flashListings.map((listing) => (
              <div key={listing.id} className="bg-dark-800 rounded-xl p-4 border border-brand-500/20">
                <p className="font-semibold text-dark-50 text-sm">{listing.coupon?.brand}</p>
                <p className="text-xs text-dark-400 font-mono mt-0.5">{listing.coupon?.code}</p>
                <div className="flex items-center justify-between mt-3">
                  <div>
                    <p className="text-brand-400 font-semibold">₹{listing.asking_price}</p>
                    <p className="text-xs text-dark-600 line-through">₹{listing.original_value}</p>
                  </div>
                  <button onClick={() => handleBuy(listing)} className="btn-primary text-xs px-3 py-1.5">
                    Buy
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Search and filter */}
      <div className="flex items-center gap-3 mb-6">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-dark-500" />
          <input
            className="input pl-9"
            placeholder="Search by brand or code..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2">
          {['all', 'sell', 'swap', 'gift'].map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-2 rounded-lg text-xs font-medium capitalize transition-all ${
                filter === f ? 'bg-brand-500 text-white' : 'bg-dark-800 text-dark-400 hover:text-dark-100'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Listings grid */}
      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 size={24} className="animate-spin text-brand-500" />
        </div>
      ) : listings.length === 0 ? (
        <div className="card text-center py-16">
          <Store size={40} className="text-dark-700 mx-auto mb-3" />
          <p className="text-dark-300 font-medium">No listings found</p>
          <p className="text-dark-500 text-sm mt-1">Be the first to list a coupon!</p>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-4">
          {listings.map((listing) => (
            <div key={listing.id} className="card hover:border-dark-700 transition-all">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <span className={`badge ${listing.listing_type === 'sell' ? 'badge-green' : listing.listing_type === 'swap' ? 'badge-blue' : 'badge-purple'} mb-2`}>
                    {listing.listing_type}
                  </span>
                  <p className="font-semibold text-dark-50 text-sm">{listing.coupon?.brand}</p>
                  <p className="text-xs text-dark-400 font-mono mt-0.5">{listing.coupon?.code}</p>
                </div>
                <div className="flex items-center gap-1 text-xs text-dark-500">
                  <Star size={12} className="text-brand-400 fill-brand-400" />
                  {listing.seller_trust_score?.toFixed(1)}
                </div>
              </div>

              <div className="bg-dark-800 rounded-xl px-3 py-2 mb-3">
                <p className="text-xs text-dark-400">Original value</p>
                <p className="text-sm font-medium text-dark-100">₹{listing.original_value}</p>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <p className="text-brand-400 font-semibold text-lg">₹{listing.asking_price}</p>
                  <p className="text-xs text-dark-500">by {listing.seller_name}</p>
                </div>
                {listing.listing_type === 'sell' && (
                  <button onClick={() => handleBuy(listing)} className="btn-primary text-sm px-4 py-2">
                    Buy
                  </button>
                )}
                {listing.listing_type === 'swap' && (
                  <button className="btn-secondary text-sm px-4 py-2">
                    Swap
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}