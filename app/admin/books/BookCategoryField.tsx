'use client';

import { useId } from 'react';
import type { CSSProperties } from 'react';
import CreatableSelect from 'react-select/creatable';
import {
  selectStyles,
  type SelectOption,
} from '@/app/components/ui/SelectField';

export interface BookCategoryOption {
  id: string;
  name: string;
  slug: string;
}

interface BookCategoryFieldProps {
  categories: BookCategoryOption[];
  newCategoryName: string | null;
  onChange: (categoryId: string | null) => void;
  onCreate: (name: string) => void;
  value: string | null;
}

const newCategoryValue = '__new_category__';

export default function BookCategoryField({
  categories,
  newCategoryName,
  onChange,
  onCreate,
  value,
}: BookCategoryFieldProps) {
  const helpId = useId();
  const options: SelectOption[] = categories.map((category) => ({
    value: category.id,
    label: category.name,
  }));
  const selectedOption = newCategoryName
    ? { value: newCategoryValue, label: newCategoryName }
    : options.find((option) => option.value === value) ?? null;

  function handleChange(option: SelectOption | null) {
    const nextValue = option?.value;
    onChange(typeof nextValue === 'string' && nextValue !== newCategoryValue ? nextValue : null);
  }

  function handleCreate(inputValue: string) {
    const name = inputValue.trim().replace(/\s+/g, ' ');
    if (name) onCreate(name);
  }

  function isValidNewOption(inputValue: string) {
    const normalized = inputValue.trim().replace(/\s+/g, ' ').toLocaleLowerCase();
    return Boolean(
      normalized &&
        normalized.length <= 80 &&
        !categories.some((category) => category.name.toLocaleLowerCase() === normalized)
    );
  }

  return (
    <div>
      <label htmlFor="book-category" className="mb-2 block text-sm font-bold text-gray-900">
        Category
      </label>
      <div
        style={
          {
            '--select-height': '3rem',
            '--select-radius': '0.75rem',
          } as CSSProperties
        }
      >
        <CreatableSelect<SelectOption, false>
          inputId="book-category"
          instanceId="book-category"
          value={selectedOption}
          options={options}
          onChange={handleChange}
          onCreateOption={handleCreate}
          isValidNewOption={isValidNewOption}
          formatCreateLabel={(inputValue) => `Create “${inputValue.trim()}”`}
          placeholder="Select or create a category"
          noOptionsMessage={() => 'Type a category name to create it'}
          isClearable
          isSearchable
          aria-describedby={helpId}
          menuPlacement="auto"
          classNamePrefix="nbtf-select"
          styles={selectStyles}
        />
      </div>
      <p id={helpId} className="mt-2 text-sm leading-6 text-gray-500">
        Select an existing category or type a new name and choose Create.
      </p>
    </div>
  );
}
