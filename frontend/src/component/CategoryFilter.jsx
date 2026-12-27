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
      <label className="content-category-filter__control">
        <span className="content-category-filter__label">Category</span>
        <select
          className="content-category-filter__trigger"
          onChange={(event) => onCategoryChange(event.target.value)}
          value={categoryValue}
        >
          <option value="">All categories</option>
          {categories.map((category) => (
            <option key={category._id} value={category._id}>{category.name}</option>
          ))}
        </select>
      </label>
      <label className="content-category-filter__control">
        <span className="content-category-filter__label">Subcategory</span>
        <select
          className="content-category-filter__trigger"
          disabled={!selectedCategory || subcategories.length === 0}
          onChange={(event) => onSubcategoryChange(event.target.value)}
          value={subcategoryValue}
        >
          <option value="">
            {!selectedCategory
              ? 'Choose a category first'
              : subcategories.length > 0
                ? 'Category only (no subcategory)'
                : 'No subcategories'}
          </option>
          {subcategories.map((subcategory) => (
            <option key={subcategory._id} value={subcategory._id}>{subcategory.name}</option>
          ))}
        </select>
      </label>
    </div>
  );
}

export default CategoryFilter;
