function ContentCategoryLabels({ category, subcategory }) {
  const legacyParentName = category?.parent?.name;
  const categoryName = legacyParentName || category?.name;
  const subcategoryName = subcategory?.name || (legacyParentName ? category.name : '');

  return (
    <>
      {categoryName && <span className="content-category">Category: {categoryName}</span>}
      {subcategoryName && (
        <>
          {' '}
          <span className="content-category">Subcategory: {subcategoryName}</span>
        </>
      )}
    </>
  );
}

export default ContentCategoryLabels;
