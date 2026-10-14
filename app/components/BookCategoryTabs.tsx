'use client';

interface CategoryTab {
  name: string;
  slug: string;
}

interface BookCategoryTabsProps {
  activeCategory: string;
  categories: CategoryTab[];
  onChange: (slug: string) => void;
}

export default function BookCategoryTabs({
  activeCategory,
  categories,
  onChange,
}: BookCategoryTabsProps) {
  const tabs = [{ slug: 'all', name: 'All books' }, ...categories];

  return (
    <div
      role="group"
      aria-label="Book categories"
      className="flex gap-2 overflow-x-auto border-b border-stone-200 pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {tabs.map((category) => {
        const isActive = category.slug === activeCategory;

        return (
          <button
            key={category.slug}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(category.slug)}
            className={`min-h-11 shrink-0 rounded-full px-5 text-sm font-bold transition-colors ${
              isActive
                ? 'bg-purple-800 text-white'
                : 'bg-stone-100 text-gray-700 hover:bg-purple-50 hover:text-purple-800'
            }`}
          >
            {category.name}
          </button>
        );
      })}
    </div>
  );
}
