import React, { useState, useEffect, useCallback, useRef } from 'react';
import './App.css';

const GitHubExplorer = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedLocation, setSelectedLocation] = useState('');
  const [sortType, setSortType] = useState('followers');

  const debounceRef = useRef(null);
  const abortRef = useRef(null);

  // Get unique locations from fetched users
  const locations = ['All', ...new Set(users.map(u => u.location).filter(l => l))];

  const fetchUsers = async (query) => {
    if (!query.trim()) {
      setUsers([]);
      return;
    }

    if (abortRef.current) {
      abortRef.current.abort();
    }

    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError('');

    try {
      // Search for users
      const searchRes = await fetch(
        `https://api.github.com/search/users?q=${encodeURIComponent(query)}&per_page=20`,
        { signal: controller.signal }
      );

      if (!searchRes.ok) throw new Error('Search failed');

      const searchData = await searchRes.json();
      const usersList = searchData.items || [];

      if (usersList.length === 0) {
        setUsers([]);
        setLoading(false);
        return;
      }

      // Get detailed info for each user
      const detailedUsers = await Promise.all(
        usersList.slice(0, 20).map(async (user) => {
          try {
            const userRes = await fetch(user.url, { signal: controller.signal });
            if (!userRes.ok) return user;
            return await userRes.json();
          } catch {
            return user;
          }
        })
      );

      setUsers(detailedUsers);
    } catch (err) {
      if (err.name !== 'AbortError') {
        setError('Failed to fetch users. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e) => {
    const value = e.target.value;
    setSearchTerm(value);

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      fetchUsers(value);
    }, 500);
  };

  // Filter and sort users
  const processedUsers = users
    .filter(user => {
      if (selectedLocation === 'All' || !selectedLocation) return true;
      return user.location === selectedLocation;
    })
    .sort((a, b) => {
      if (sortType === 'followers') return (b.followers || 0) - (a.followers || 0);
      if (sortType === 'repos') return (b.public_repos || 0) - (a.public_repos || 0);
      if (sortType === 'name') return (a.name || a.login).localeCompare(b.name || b.login);
      return 0;
    });

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (abortRef.current) abortRef.current.abort();
    };
  }, []);

  return (
    <div className="app">
      <div className="header">
        <h1>🔍 GitHub Explorer</h1>
        <p>Discover amazing developers on GitHub</p>
      </div>

      <div className="search-section">
        <input
          type="text"
          className="search-input"
          placeholder="Search by username or name (e.g., octocat, torvalds)"
          value={searchTerm}
          onChange={handleSearch}
        />

        {users.length > 0 && (
          <div className="controls">
            <select
              className="filter-select"
              value={selectedLocation}
              onChange={(e) => setSelectedLocation(e.target.value)}
            >
              <option value="All">📍 All Locations</option>
              {locations.filter(l => l !== 'All').map(loc => (
                <option key={loc} value={loc}>{loc}</option>
              ))}
            </select>

            <select
              className="sort-select"
              value={sortType}
              onChange={(e) => setSortType(e.target.value)}
            >
              <option value="followers">⭐ Sort by Followers</option>
              <option value="repos">📦 Sort by Repositories</option>
              <option value="name">📝 Sort by Name</option>
            </select>
          </div>
        )}
      </div>

      {loading && (
        <div className="loading">
          <div className="spinner"></div>
          <p>Searching GitHub...</p>
        </div>
      )}

      {error && (
        <div className="error-message">
          ⚠️ {error}
        </div>
      )}

      {!loading && users.length === 0 && searchTerm && !error && (
        <div className="empty-state">
          <div className="empty-icon">😕</div>
          <h3>No users found</h3>
          <p>Try a different search term</p>
        </div>
      )}

      {!loading && searchTerm === '' && (
        <div className="empty-state">
          <div className="empty-icon">🚀</div>
          <h3>Start Exploring</h3>
          <p>Enter a GitHub username above to begin</p>
        </div>
      )}

      <div className="users-grid">
        {processedUsers.map(user => (
          <div key={user.id} className="user-card">
            <img 
              src={user.avatar_url} 
              alt={user.login}
              className="user-avatar"
            />
            <div className="user-details">
              <h3>{user.name || user.login}</h3>
              <p className="username">@{user.login}</p>
              {user.bio && <p className="bio">{user.bio.substring(0, 100)}</p>}
              <div className="user-stats">
                <span>📍 {user.location || 'Unknown'}</span>
                <span>📦 {user.public_repos || 0} repos</span>
                <span>⭐ {user.followers || 0} followers</span>
              </div>
              <a 
                href={user.html_url} 
                target="_blank" 
                rel="noopener noreferrer"
                className="profile-link"
              >
                View Profile →
              </a>
            </div>
          </div>
        ))}
      </div>

      {processedUsers.length > 0 && (
        <div className="footer-stats">
          Showing {processedUsers.length} of {users.length} users
        </div>
      )}
    </div>
  );
};

export default GitHubExplorer;