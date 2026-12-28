import { useState } from 'react';

function SearchableSelect({
  label,
  value,
  options,
  placeholder,
  disabled = false,
  onChange,
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const selectedOption = options.find((option) => option.value === value);
  const placeholderOption = options.find((option) => !option.value);
  const selectableOptions = options.filter((option) => option.value);
  const normalizedSearch = search.trim().toLocaleLowerCase();
  const filteredOptions = selectableOptions.filter((option) => (
    option.label.toLocaleLowerCase().includes(normalizedSearch)
  ));
  const listboxId = `searchable-select-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

  const closeMenu = () => {
    setOpen(false);
    setSearch('');
  };

  return (
    <div className="searchable-select">
      {label && <span className="searchable-select__label">{label}</span>}
      <button
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={label}
        aria-controls={listboxId}
        className="searchable-select__trigger"
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        type="button"
      >
        <span>{selectedOption?.label || placeholder}</span>
        <span aria-hidden="true">⌄</span>
      </button>
      {open && (
        <div className="searchable-select__menu">
          <input
            aria-label={`Search ${label || 'options'}`}
            autoComplete="off"
            className="searchable-select__search"
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') closeMenu();
            }}
            placeholder={`Search ${label?.toLowerCase() || 'options'}...`}
            value={search}
          />
          <div
            aria-label={`${label || 'Options'} choices`}
            className="searchable-select__options"
            id={listboxId}
            role="listbox"
          >
            {placeholderOption && (
              <button
                aria-selected={!value}
                className="searchable-select__placeholder"
                onClick={() => {
                  onChange('');
                  closeMenu();
                }}
                role="option"
                type="button"
              >
                {placeholderOption.label}
              </button>
            )}
            <div className="searchable-select__results">
              {selectableOptions.length === 0 ? (
                <p className="searchable-select__empty">No options available.</p>
              ) : filteredOptions.length === 0 ? (
                <p className="searchable-select__empty">No matching options.</p>
              ) : filteredOptions.map((option) => (
                <button
                  aria-selected={option.value === value}
                  className="searchable-select__option"
                  key={option.value}
                  onClick={() => {
                    onChange(option.value);
                    closeMenu();
                  }}
                  role="option"
                  type="button"
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default SearchableSelect;
