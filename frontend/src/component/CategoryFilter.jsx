import SearchableSelect from './SearchableSelect';

function CategoryFilter({
  categories,
  categoryValue,
  subcategoryValue,
  onCategoryChange,
  onSubcategoryChange,
}) {
  const selectedCategory = categories.find((category) => category._id === categoryValue);
  const subcategories = selectedCategory?.children || [];

  return (
    <div className="content-category-filter">
      <div className="content-category-filter__control">
        <SearchableSelect
          label="Category"
          onChange={onCategoryChange}
          options={[
            { value: '', label: 'All categories' },
            ...categories.map((category) => ({ value: category._id, label: category.name })),
          ]}
          placeholder="All categories"
          value={categoryValue}
        />
      </div>
      <div className="content-category-filter__control">
        <SearchableSelect
          label="Subcategory"
          onChange={onSubcategoryChange}
          options={[
            {
              value: '',
              label: !selectedCategory
                ? 'Choose a category first'
                : subcategories.length > 0
                  ? 'Category only (no subcategory)'
                  : 'No subcategories',
            },
            ...subcategories.map((subcategory) => ({ value: subcategory._id, label: subcategory.name })),
          ]}
          placeholder={
            !selectedCategory
              ? 'Choose a category first'
              : subcategories.length > 0
                ? 'Category only (no subcategory)'
                : 'No subcategories'
          }
          disabled={!selectedCategory || subcategories.length === 0}
          value={subcategoryValue}
        />
      </div>
    </div>
  );
}

export default CategoryFilter;
