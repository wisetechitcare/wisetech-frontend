import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { KTIcon } from '@metronic/helpers';
import { Button } from '@/ds/ui/button';
import { Item } from '@/ds/ui/item';
import {
  HighlightMatch,
  isSearchTypeEnabled,
  performGlobalSearch,
  UnifiedSearchResult,
  SearchMatchField,
  SearchResultType,
} from '@app/utils/search';
import { isPackEnabled } from '@utils/tenantPacks';
import AutoAwesomeIconModule from '@mui/icons-material/AutoAwesome';
import BusinessIconModule from '@mui/icons-material/Business';
import PersonIconModule from '@mui/icons-material/Person';
import AssignmentIconModule from '@mui/icons-material/Assignment';
import AccountTreeIconModule from '@mui/icons-material/AccountTree';
import PeopleIconModule from '@mui/icons-material/People';
import CheckCircleIconModule from '@mui/icons-material/CheckCircle';
import ExploreIconModule from '@mui/icons-material/Explore';
import AssessmentIconModule from '@mui/icons-material/Assessment';
import KeyboardReturnIconModule from '@mui/icons-material/KeyboardReturn';
import { resolveReactComponent } from '@utils/resolveReactComponent';
import './GlobalSearch.css';
import { pressableProps } from '@app/modules/common/components/ui/a11y';
import { Badge } from '@/ds/ui/badge';

const AutoAwesomeIcon = resolveReactComponent<typeof AutoAwesomeIconModule>(AutoAwesomeIconModule);
const BusinessIcon = resolveReactComponent<typeof BusinessIconModule>(BusinessIconModule);
const PersonIcon = resolveReactComponent<typeof PersonIconModule>(PersonIconModule);
const AssignmentIcon = resolveReactComponent<typeof AssignmentIconModule>(AssignmentIconModule);
const AccountTreeIcon = resolveReactComponent<typeof AccountTreeIconModule>(AccountTreeIconModule);
const PeopleIcon = resolveReactComponent<typeof PeopleIconModule>(PeopleIconModule);
const CheckCircleIcon = resolveReactComponent<typeof CheckCircleIconModule>(CheckCircleIconModule);
const ExploreIcon = resolveReactComponent<typeof ExploreIconModule>(ExploreIconModule);
const AssessmentIcon = resolveReactComponent<typeof AssessmentIconModule>(AssessmentIconModule);
const KeyboardReturnIcon = resolveReactComponent<typeof KeyboardReturnIconModule>(KeyboardReturnIconModule);

interface GlobalSearchProps {
  restrictType?: 'Project' | 'Company' | 'Contact' | 'Lead' | 'Employee' | 'Task' | 'Navigation' | 'KPI';
  onSelect?: (result: UnifiedSearchResult) => void;
  placeholder?: string;
  className?: string;
}

const GlobalSearch: React.FC<GlobalSearchProps> = ({
  restrictType,
  onSelect,
  placeholder = "Search...",
  className = ""
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<UnifiedSearchResult[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false); // For mobile full-screen
  const [isLoading, setIsLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [filterType, setFilterType] = useState<string>('All');
  const [history, setHistory] = useState<string[]>([]);
  const [modifierKey, setModifierKey] = useState('Ctrl');

  useEffect(() => {
    if (typeof window !== 'undefined' && navigator.platform.toUpperCase().indexOf('MAC') >= 0) {
      setModifierKey('⌘');
    }
  }, []);
  
  const dropdownRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Mobile detection
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Sync isExpanded with isOpen for consistency
  useEffect(() => {
    if (isExpanded) {
      setTimeout(() => mobileInputRef.current?.focus(), 100);
    }
  }, [isExpanded]);

  // Deep Linking: Sync query with URL (only when NOT restricted)
  useEffect(() => {
    if (restrictType) return;
    const q = searchParams.get('q');
    if (q && q !== query) {
      setQuery(q);
      setIsOpen(true);
    }
  }, [searchParams, restrictType]);

  /**
   * Deep-link the search text as `?q=`, and ONLY that param.
   *
   * This used to write `{ q: query }` / `{}`, which replaced the entire query string —
   * so every other param on the page (a list's `?tab=`, its filters) was wiped whenever
   * this effect ran. It runs on every MOUNT, and this component is remounted by the
   * header whenever the viewport crosses the mobile breakpoint (991.98px): zooming to
   * 200% dropped `?tab=projects` and bounced the page back to its first tab.
   *
   * Now it merges into the existing params, and returns early when `q` already matches,
   * so a mount with an empty box writes nothing at all.
   */
  useEffect(() => {
    if (restrictType) return;
    const desired = query.trim();
    if ((searchParams.get('q') ?? '') === desired) return;
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (desired) next.set('q', desired);
        else next.delete('q');
        return next;
      },
      { replace: true },
    );
  }, [query, restrictType, searchParams, setSearchParams]);

  // Load history from localStorage (scoped to restrictType if present)
  const historyKey = restrictType ? `global_search_history_${restrictType.toLowerCase()}` : 'global_search_history';

  useEffect(() => {
    const savedHistory = localStorage.getItem(historyKey);
    if (savedHistory) {
      setHistory(JSON.parse(savedHistory));
    } else {
      setHistory([]);
    }
  }, [historyKey]);

  const addToHistory = (q: string) => {
    if (!q || q.trim().length < 2) return;
    const newHistory = [q, ...history.filter(h => h !== q)].slice(0, 5);
    setHistory(newHistory);
    localStorage.setItem(historyKey, JSON.stringify(newHistory));
  };

  const removeFromHistory = (e: React.MouseEvent, q: string) => {
    e.stopPropagation();
    const newHistory = history.filter(h => h !== q);
    setHistory(newHistory);
    localStorage.setItem(historyKey, JSON.stringify(newHistory));
  };

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      // Don't trigger global keyboard shortcut for scoped searches
      if (restrictType) return;
      // A page with its own search on this shortcut has already taken it.
      if (e.defaultPrevented) return;

      // Ctrl+K or Cmd+K
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setIsOpen(true);
        inputRef.current?.focus();
      }
      
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        setIsOpen(true);
        inputRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleGlobalKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleGlobalKeyDown);
    };
  }, [history, restrictType]);

  // Search logic with debounce + AbortController to cancel stale requests
  useEffect(() => {
    if (!query || query.trim().length < 2) {
      setResults([]);
      setIsOpen(query.trim().length > 0);
      return;
    }

    const timer = setTimeout(async () => {
      // Cancel any in-flight request from the previous keystroke
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setIsLoading(true);
      try {
        let searchResults = await performGlobalSearch(query, controller.signal);
        if (restrictType) {
          searchResults = searchResults.filter(r => r.type === restrictType);
        }
        setResults(searchResults);
        setIsOpen(true);
        setActiveIndex(-1);
      } catch (error: any) {
        if (error?.name !== 'CanceledError' && error?.name !== 'AbortError') {
          console.error('Global search error:', error);
        }
      } finally {
        setIsLoading(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [query, restrictType]);

  const filterMap: Record<string, SearchResultType | 'All'> = {
    All: 'All',
    Projects: 'Project',
    Leads: 'Lead',
    Companies: 'Company',
    Contacts: 'Contact',
    Employees: 'Employee',
    Tasks: 'Task',
    Pages: 'Navigation',
  };

  const types = (
    ['All', 'Projects', 'Leads', 'Companies', 'Contacts', 'Employees', 'Tasks', 'Pages'] as const
  ).filter((t) => t === 'All' || isSearchTypeEnabled(filterMap[t] as SearchResultType));

  // Drop stale filter if pack turned off mid-session
  const effectiveFilter = types.includes(filterType as (typeof types)[number]) ? filterType : 'All';
  const filteredResults =
    effectiveFilter === 'All' ? results : results.filter((r) => r.type === filterMap[effectiveFilter]);
  const bestMatches = effectiveFilter === 'All' ? results.slice(0, 3) : [];
  const bestMatchIds = new Set(bestMatches.map((r) => r.id));
  // Categorized list excludes items already shown in Best Match to avoid duplication
  const categorizedResults = filteredResults.filter((r) => !bestMatchIds.has(r.id));

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev < filteredResults.length - 1 ? prev + 1 : prev));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev > -1 ? prev - 1 : prev));
    } else if (e.key === 'Enter') {
      if (activeIndex >= 0) {
        addToHistory(query);
        if (onSelect) {
          onSelect(filteredResults[activeIndex]);
        } else {
          navigate(filteredResults[activeIndex].path);
        }
        setIsOpen(false);
      } else {
        addToHistory(query);
        if (!onSelect) {
          navigate(`/search-results?q=${encodeURIComponent(query)}`);
        }
        setIsOpen(false);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  const handleResultClick = (result: UnifiedSearchResult) => {
    // Analytics (Phase 4)
    console.log(`[Search Analytics] Selected ${result.type}: ${result.title} (ID: ${result.id})`);

    addToHistory(query);
    if (onSelect) {
      onSelect(result);
    } else {
      navigate(result.path);
    }
    setIsOpen(false);
    setIsExpanded(false);
    setQuery('');
  };


  return (
    <div className={`global-search-container ${isMobile ? 'mobile-mode' : ''} ${className}`} ref={dropdownRef}>
      {isMobile ? (
        <Button
          variant="ghost"
          size="icon"
          aria-label="Search"
          onClick={() => setIsExpanded(true)}
        >
          <KTIcon iconName="magnifier" className="fs-2 text-primary" />
        </Button>
      ) : (
        <div className={`global-search-input-wrapper ${isOpen ? 'active' : ''}`}>
          {restrictType ? (
            <span style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', display: 'flex', alignItems: 'center', pointerEvents: 'none', color: '#94a3b8' }}>
              <KTIcon iconName="magnifier" className="fs-4" />
            </span>
          ) : (
            <AutoAwesomeIcon sx={{ fontSize: '1.25rem', color: 'var(--wt-accent, #009ef7)', position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', zIndex: 2 }} />
          )}
          <input
            ref={inputRef}
            type="text"
            className="form-control global-search-input"
            placeholder={placeholder}
            style={restrictType ? { paddingLeft: '38px' } : undefined}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            onFocus={() => setIsOpen(true)}
          />
          {!query && !isLoading && (
            <div className="search-shortcut-badge">
              <span className="search-shortcut-btn">{modifierKey}</span>
              <span className="search-shortcut-btn">K</span>
            </div>
          )}
          {isLoading && (
            <div className="search-spinner-wrapper">
              <span className="spinner-border spinner-border-sm text-primary"></span>
            </div>
          )}
        </div>
      )}

      {/* Desktop Dropdown OR Mobile Full Screen Overlay */}
      {(isOpen || isExpanded) && (
        <div className={`global-search-dropdown ${isExpanded ? 'is-expanded' : ''} shadow-lg rounded-xl overflow-hidden`}>
          {isExpanded && (
            <div className="mobile-search-header p-4 border-bottom d-flex align-items-center gap-3">
              <Button variant="ghost" size="icon-sm" aria-label="Close search" onClick={() => setIsExpanded(false)}>
                <KTIcon iconName="arrow-left" className="fs-1" />
              </Button>
              <div className="flex-grow-1 position-relative">
                <input
                  ref={mobileInputRef}
                  type="text"
                  className="form-control border-0 fs-5 px-0"
                  placeholder="Search everything..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={handleKeyDown}
                />
              </div>
              {isLoading && <span className="spinner-border spinner-border-sm text-primary"></span>}
            </div>
          )}
          {/* Filters Bar */}
          {!restrictType && (
            <div className="search-filters-bar px-4 py-2 border-bottom bg-gray-50 d-flex gap-2 overflow-auto">
              {types.map(t => (
                <Button
                  key={t}
                  size="xs"
                  variant={effectiveFilter === t ? 'default' : 'outline'}
                  aria-pressed={effectiveFilter === t}
                  onClick={() => setFilterType(t)}
                >
                  {t}
                </Button>
              ))}
            </div>
          )}

          {query.length < 2 && history.length > 0 && (
            <div className="search-history-section px-4 py-3">
              <div className="fs-9 fw-bold text-gray-500 text-uppercase mb-2 d-flex justify-content-between align-items-center">
                <span>Recent Searches</span>
                <Button variant="link" size="xs" onClick={() => { setHistory([]); localStorage.removeItem(historyKey); }}>Clear All</Button>
              </div>
              {history.map((h, i) => (
                // The row picks the search (a kit Item rendered as a button); its remove button
                // sits beside it in the same row, never inside a button.
                <div
                  key={i}
                  className="history-item d-flex align-items-center justify-content-between hover-bg-light rounded group"
                  style={{ padding: '0 0.5rem 0 0' }}
                >
                  <Item
                    render={<button type="button" />}
                    onClick={() => setQuery(h)}
                    className="flex-1 flex-nowrap gap-0 border-0 text-left"
                    style={{ padding: '0.5rem' }}
                  >
                    <KTIcon iconName="time" className="fs-6 text-gray-400 me-2" />
                    <span className="fs-7 text-gray-700">{h}</span>
                  </Item>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    aria-label={`Remove "${h}" from recent searches`}
                    className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                    onClick={(e) => removeFromHistory(e, h)}
                  >
                    <KTIcon iconName="cross" className="fs-9" />
                  </Button>
                </div>
              ))}
            </div>
          )}

          {isLoading ? (
            <div className="search-skeleton-loader p-4">
              {[1, 2, 3, 4].map(i => (
                <div key={i} className="skeleton-item d-flex align-items-center mb-4">
                  <div className="skeleton-circle me-3"></div>
                  <div className="skeleton-lines flex-grow-1">
                    <div className="skeleton-line-long mb-2"></div>
                    <div className="skeleton-line-short"></div>
                  </div>
                </div>
              ))}
            </div>
          ) : query.length >= 2 && results.length > 0 ? (
            <div className="search-results-list scroll-y mh-400px">
              {/* Best Match Section */}
              {effectiveFilter === 'All' && bestMatches.length > 0 && (
                <div className="search-section bg-light-primary-subtle border-bottom border-gray-200">
                  <div className="search-section-header px-4 py-2 d-flex align-items-center">
                    <span className="section-title fw-bold text-primary fs-8 text-uppercase">Best Match</span>
                  </div>
                  {bestMatches.map((result, idx) => (
                    <div data-wt-control="row" {...pressableProps(() => handleResultClick(result))}
                      key={`best-${result.id}`}
                      className={`search-result-item d-flex align-items-center px-4 py-3 cursor-pointer transition-all ${
                        activeIndex === idx ? 'bg-light-primary' : 'hover-bg-light'
                      }`}
                      onClick={() => handleResultClick(result)}
                    >
                      {renderResultItem(result, query)}
                    </div>
                  ))}
                </div>
              )}

              {/* Categorized Results */}
              {(['Navigation', 'KPI', 'Company', 'Contact', 'Lead', 'Project', 'Employee', 'Task'] as SearchResultType[])
                .filter(
                  (type) =>
                    isSearchTypeEnabled(type) &&
                    (effectiveFilter === 'All' || filterMap[effectiveFilter] === type),
                )
                .map((type) => {
                  const typeResults = categorizedResults.filter(r => r.type === type);
                  if (typeResults.length === 0) return null;

                  const sectionLabels: Record<string, string> = {
                    Navigation: 'Pages / Navigation',
                    KPI: 'Dashboard / KPIs',
                    Company: 'Companies',
                    Contact: 'Contacts',
                    Lead: 'Leads',
                    Project: 'Projects',
                    Employee: 'Employees',
                    Task: 'Tasks'
                  };

                  return (
                    <div key={type} className="search-section border-bottom border-gray-200 last:border-0">
                      <div className="search-section-header bg-light-gray px-4 py-2 d-flex justify-content-between align-items-center">
                        <span className="section-title fw-bold text-gray-700 fs-8 text-uppercase">{sectionLabels[type]}</span>
                        <Badge variant="info" className="section-count">{typeResults.length}</Badge>
                      </div>
                      {typeResults.slice(0, 10).map((result, idx) => (
                        <div data-wt-control="row" {...pressableProps(() => handleResultClick(result))}
                          key={result.id}
                          className={`search-result-item d-flex align-items-center px-4 py-3 cursor-pointer transition-all ${
                            activeIndex === bestMatches.length + idx ? 'bg-light-primary' : 'hover-bg-light'
                          }`}
                          onClick={() => handleResultClick(result)}
                        >
                          {renderResultItem(result, query)}
                        </div>
                      ))}
                    </div>
                  );
                })}
              
              {!restrictType && (
                <div data-wt-control="row" {...pressableProps(() => navigate(`/search-results?q=${encodeURIComponent(query)}`))} className="search-footer" onClick={() => navigate(`/search-results?q=${encodeURIComponent(query)}`)}>
                  <span>Search for "{query}" across all fields</span>
                  <KeyboardReturnIcon className="fs-4" />
                </div>
              )}
            </div>
          ) : query.length >= 2 && !isLoading && (
            <div className="search-empty-state py-10 px-4 text-center">
              <KTIcon iconName="search" className="fs-1 text-muted mb-2" />
              <p className="fw-bold text-gray-700">No results found for "{query}"</p>
              <span className="text-muted fs-7">
                {isPackEnabled('psa')
                  ? 'Try refining your search or removing filters'
                  : 'Try an employee name, code, or HR page — CRM and projects are not in this plan'}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const renderResultItem = (result: UnifiedSearchResult, query: string) => {
  const matchingField = result.matches?.find((m: SearchMatchField) => m.isMatch);
  return (
    <>
      <div className="symbol symbol-35px me-3">
        <span className={`symbol-label bg-light-${getTypeColor(result.type)} shadow-sm`}>
          {result.type === 'Company' && <BusinessIcon className={`fs-5 text-${getTypeColor(result.type)}`} />}
          {result.type === 'Contact' && <PersonIcon className={`fs-5 text-${getTypeColor(result.type)}`} />}
          {result.type === 'Lead' && <AssignmentIcon className={`fs-5 text-${getTypeColor(result.type)}`} />}
          {result.type === 'Project' && <AccountTreeIcon className={`fs-5 text-${getTypeColor(result.type)}`} />}
          {result.type === 'Employee' && <PeopleIcon className={`fs-5 text-${getTypeColor(result.type)}`} />}
          {result.type === 'Task' && <CheckCircleIcon className={`fs-5 text-${getTypeColor(result.type)}`} />}
          {result.type === 'Navigation' && <ExploreIcon className={`fs-5 text-${getTypeColor(result.type)}`} />}
          {result.type === 'KPI' && <AssessmentIcon className={`fs-5 text-${getTypeColor(result.type)}`} />}
        </span>
      </div>
      <div className="d-flex flex-column flex-grow-1 overflow-hidden">
        <span className="fs-7 fw-bold text-gray-800 text-truncate">
          <HighlightMatch text={result.title} query={query} />
        </span>
        <div className="d-flex align-items-center gap-2 mt-1">
          {matchingField ? (
            <span className="fs-9 text-muted d-flex align-items-center">
              <span className="fw-bold me-1 text-gray-500">{matchingField.label}:</span>
              <HighlightMatch text={matchingField.value} query={query} />
            </span>
          ) : (
            <span className="fs-9 text-muted text-truncate">{result.subtitle}</span>
          )}
        </div>
      </div>
      {(result as any).score > 100 && (
        <Badge variant='success' className='ml-2 shrink-0'>High Match</Badge>
      )}
    </>
  );
};

const getTypeColor = (type: string) => {
  switch (type) {
    case 'Navigation': return 'primary';
    case 'KPI': return 'info';
    case 'Company': return 'primary';
    case 'Contact': return 'success';
    case 'Lead': return 'warning';
    case 'Project': return 'info';
    case 'Employee': return 'danger';
    case 'Task': return 'dark';
    default: return 'primary';
  }
};

export default GlobalSearch;
