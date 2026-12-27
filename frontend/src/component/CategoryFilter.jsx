import { useEffect, useRef, useState } from 'react';

function CategoryFilter({ categories, value, onChange }) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef(null);
  const searchRef = useRef(null);
  const selectedCategory = categories.find((category) => category._id === value);
  const normalizedSearch = search.trim().toLocaleLowerCase();
  const filteredCategories = categories.filter((category) => (
    category.name.toLocaleLowerCase().includes(normalizedSearch)
  ));

  useEffect(() => {
    if (!isOpen) return undefined;

    const closeOnOutsideClick = (event) => {
      if (!containerRef.current?.contains(event.target)) setIsOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    searchRef.current?.focus();

    return () => document.removeEventListener('pointerdown', closeOnOutsideClick);
  }, [isOpen]);

  const selectCategory = (categoryId) => {
    onChange(categoryId);
    setSearch('');
    setIsOpen(false);
  };

  return (
    <div className="content-category-filter" ref={containerRef}>
      <span className="content-category-filter__label">Filter by category</span>
      <div className="content-category-filter__control">
        <button
          aria-expanded={isOpen}
          aria-haspopup="listbox"
          className="content-category-filter__trigger"
          onClick={() => setIsOpen((open) => !open)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setIsOpen(false);
          }}
          type="button"
        >
          <span>{selectedCategory?.name || 'All categories'}</span>
          <span aria-hidden="true">{isOpen ? '⌃' : '⌄'}</span>
        </button>
        {isOpen && (
          <div className="content-category-filter__menu">
            <input
              aria-label="Search categories"
              autoFocus
              className="content-category-filter__search"
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search categories..."
              ref={searchRef}
              type="search"
              value={search}
            />
            <div aria-label="Categories" className="content-category-filter__options" role="listbox">
              <button
                aria-selected={!value}
                className={`content-category-filter__option${!value ? ' is-selected' : ''}`}
                onClick={() => selectCategory('')}
                role="option"
                type="button"
              >
                All categories
              </button>
              {filteredCategories.map((category) => (
                <button
                  aria-selected={value === category._id}
                  className={`content-category-filter__option${value === category._id ? ' is-selected' : ''}`}
                  key={category._id}
                  onClick={() => selectCategory(category._id)}
                  role="option"
                  type="button"
                >
                  {category.name}
                </button>
              ))}
              {filteredCategories.length === 0 && (
                <p className="content-category-filter__empty">No categories found.</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default CategoryFilter;
