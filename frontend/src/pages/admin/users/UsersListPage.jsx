// active, and blocked user counts alongside search, status filtering, sorting,

import { useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import {
  Search,
  X,
  RotateCw,
  Eye,
  Ban,
  Users,
  UserCheck,
  ArrowUpDown,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import BlockConfirmModal from '@/components/admin/modals/BlockConfirmModal';
import ImagePreviewModal from '@/components/admin/modals/ImagePreviewModal';
import MobifysSelect from '@/components/common/MobifysSelect';
import TimelessLoader from '@/components/common/TimelessLoader';
import PageLimitInput from '@/components/common/PageLimitInput';
import useAdminListLoader from '@/hooks/useAdminListLoader';
import StatusSegmentedToggle from '@/components/common/StatusSegmentedToggle';
import UserAvatar from './UserAvatar';
import '@/styles/adminConfirmModal.css';
import '@/styles/pages/admin/users/UsersListPage.css';

// --- Config / Constants ---
const SORT_OPTIONS = [
  { value: 'latest', label: 'Latest Registered' },
  { value: 'oldest', label: 'Oldest Registered' },
  { value: 'name_asc', label: 'Name (Aâ€“Z)' },
  { value: 'name_desc', label: 'Name (Zâ€“A)' },
  { value: 'wallet_desc', label: 'Wallet (Highâ€“Low)' },
  { value: 'wallet_asc', label: 'Wallet (Lowâ€“High)' },
];

export default function UsersList() {
  // --- Component State & Hooks ---
  const [users, setUsers] = useState([]);
  const [appliedSearch, setAppliedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('latest');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const {
    register: registerSearch,
    control: searchControl,
    handleSubmit: handleSearchFormSubmit,
    reset: resetSearchForm,
  } = useForm({
    defaultValues: { search: '' },
  });

  const watchedSearch = useWatch({ control: searchControl, name: 'search', defaultValue: '' });
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalUsers: 0,
    showingFrom: 0,
    showingTo: 0,
  });
  const [stats, setStats] = useState({
    total: 0,
    active: 0,
    blocked: 0,
  });
  const [selectedUser, setSelectedUser] = useState(null);
  const [previewUser, setPreviewUser] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  // --- Load Data on Mount & Filter Changes (useEffect) ---
  const fetchUsers = useCallback(async () => {
    const { data } = await axiosInstance.get('/admin/users', {
      params: {
        search: appliedSearch,
        status: statusFilter,
        sort: sortBy,
        page,
        limit,
      },
    });
    return data;
  }, [appliedSearch, statusFilter, sortBy, page, limit]);

  const applyUsersResponse = useCallback((data) => {
    setUsers(data.users);
    setPagination(data.pagination);
    if (data.stats) setStats(data.stats);
  }, []);

  const { loading, reload: reloadUsersList } = useAdminListLoader({
    fetchPage: fetchUsers,
    applyData: applyUsersResponse,
    errorMessage: 'Failed to load users',
  });

  // --- Event Handlers (Clicks / Submits) ---
  const handleRefresh = async () => {
    await reloadUsersList();
  };

  const handleSearchSubmit = handleSearchFormSubmit(({ search }) => {
    setPage(1);
    setAppliedSearch(search.trim());
  });

  const handleClearSearch = () => {
    resetSearchForm({ search: '' });
    setAppliedSearch('');
    setPage(1);
  };

  const handleConfirmToggleBlock = async () => {
    if (!selectedUser) return;
    const target = selectedUser;
    const becomingBlocked = !target.isBlocked;
    const applyBlockDelta = (blocked) =>
      setStats((prev) => ({
        ...prev,
        blocked: prev.blocked + (blocked ? 1 : -1),
        active: prev.active + (blocked ? -1 : 1),
      }));
    setActionLoading(true);
    // Optimistic update: flip the row in place, no refetch/loader flash.
    setUsers((prev) =>
      prev.map((u) => (u._id === target._id ? { ...u, isBlocked: becomingBlocked } : u))
    );
    applyBlockDelta(becomingBlocked);
    try {
      const { data } = await axiosInstance.patch(
        `/admin/users/${target._id}/toggle-block`
      );
      toast.success(data.message);
      setSelectedUser(null);
    } catch (err) {
      setUsers((prev) =>
        prev.map((u) => (u._id === target._id ? { ...u, isBlocked: target.isBlocked } : u))
      );
      applyBlockDelta(target.isBlocked);
      toast.error(err.response?.data?.message || 'Action failed');
    } finally {
      setActionLoading(false);
    }
  };

  // --- UI Render (JSX) ---
  return (
    <div className="users-page">
      {/* Page title and subtitle */}
      <div className="page-header">
        <h1>Users Management</h1>
        <p>
          Manage registered users, search accounts, and control access.
        </p>
      </div>

      <div className="user-stats-grid">
        <button
          type="button"
          onClick={() => {
            setStatusFilter('all');
            setPage(1);
          }}
          className={`user-stat-card ${statusFilter === 'all' ? 'is-selected' : ''}`}
        >
          <div className="stat-icon-box total">
            <Users size={18} />
          </div>
          <div className="stat-content">
            <span className="stat-label">Total Users</span>
            <strong className="stat-value">{stats.total.toLocaleString('en-IN')}</strong>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter('active');
            setPage(1);
          }}
          className={`user-stat-card ${statusFilter === 'active' ? 'is-selected' : ''}`}
        >
          <div className="stat-icon-box active">
            <UserCheck size={18} />
          </div>
          <div className="stat-content">
            <span className="stat-label">Active Users</span>
            <strong className="stat-value">{stats.active.toLocaleString('en-IN')}</strong>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter('blocked');
            setPage(1);
          }}
          className={`user-stat-card ${statusFilter === 'blocked' ? 'is-selected' : ''}`}
        >
          <div className="stat-icon-box blocked">
            <Ban size={18} />
          </div>
          <div className="stat-content">
            <span className="stat-label">Blocked Users</span>
            <strong className="stat-value">{stats.blocked.toLocaleString('en-IN')}</strong>
          </div>
        </button>
      </div>

      <div className="toolbar-card">
        <div className="toolbar-controls">
          <form onSubmit={handleSearchSubmit} className="search-form-box">
            <Search className="search-icon" size={16} />
            <input
              type="text"
              placeholder="Search by name, email, or phone..."
              className="search-input"
              {...registerSearch('search')}
            />
            {(watchedSearch || appliedSearch) && (
              <button
                type="button"
                onClick={handleClearSearch}
                title="Clear search"
                className="clear-search-btn"
              >
                <X size={14} />
              </button>
            )}
          </form>

          <button type="button" onClick={handleSearchSubmit} className="btn-search-submit">
            Search
          </button>

          <button type="button" onClick={handleRefresh} title="Refresh" className="btn-refresh">
            <RotateCw size={15} />
          </button>
        </div>

        <MobifysSelect
          id="users-sort-select"
          className="sort-control-group"
          value={sortBy}
          onChange={(nextSort) => {
            setSortBy(nextSort);
            setPage(1);
          }}
          options={SORT_OPTIONS}
          prefix="Sort by:"
          leadingIcon={ArrowUpDown}
          align="right"
          ariaLabel="Sort users"
        />
      </div>

      {/* Users table and pagination footer */}
      <div className="table-card">
        <div className="table-scroll">
          <table className="users-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Joined</th>
                <th>Wallet</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="table-empty-cell">
                    <TimelessLoader size="md" label="Loading users..." />
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="table-empty-cell">
                    No users found matching your search.
                  </td>
                </tr>
              ) : (
                users.map((user) => (
                  <tr key={user._id}>
                    <td>
                      <div className="user-cell">
                        <UserAvatar user={user} size="sm" onPreview={setPreviewUser} />
                        <div>
                          <div className="user-name">{user.name}</div>
                          <div className="user-sub">
                            {user.email} {user.phone ? `â€¢ ${user.phone}` : ''}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td>
                      {new Date(user.createdAt).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>

                    <td className="wallet-text">
                      â‚¹{(user.walletBalance || 0).toLocaleString('en-IN')}
                    </td>

                    <td>
                      <StatusSegmentedToggle
                        isOn={!user.isBlocked}
                        onLabel="Active"
                        offLabel="Blocked"
                        disabled={actionLoading}
                        onToggle={() => setSelectedUser(user)}
                        ariaLabel={`Account status for ${user.name}`}
                      />
                    </td>

                    <td>
                      <div className="action-buttons">
                        <Link
                          to={`/admin/users/${user._id}`}
                          state={{ breadcrumbLabel: user.name || user.email }}
                          title="View Details"
                          className="icon-action-btn"
                        >
                          <Eye size={16} />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="pagination-footer">
          <div className="pagination-footer-left">
            <div>
              Showing <strong>{pagination.showingFrom}</strong>â€“
              <strong>{pagination.showingTo}</strong> of{' '}
              <strong>{pagination.totalUsers}</strong> registered users
            </div>
            <span className="footer-limit-dot" aria-hidden="true">â€¢</span>
            <PageLimitInput
              id="users-page-limit"
              value={limit}
              onChange={(nextLimit) => {
                setLimit(nextLimit);
                setPage(1);
              }}
            />
          </div>

          <div className="pagination-pages">
            {Array.from({ length: pagination.totalPages }, (_, i) => i + 1).map((pageNum) => (
              <button
                key={pageNum}
                onClick={() => setPage(pageNum)}
                className={page === pageNum ? 'page-btn active' : 'page-btn'}
              >
                {pageNum}
              </button>
            ))}
          </div>
        </div>
      </div>

      <BlockConfirmModal
        user={selectedUser}
        loading={actionLoading}
        onClose={() => setSelectedUser(null)}
        onConfirm={handleConfirmToggleBlock}
      />

      <ImagePreviewModal
        imageUrl={previewUser?.profileImage}
        title={previewUser?.name}
        subtitle={previewUser?.email}
        onClose={() => setPreviewUser(null)}
      />
    </div>
  );
}
