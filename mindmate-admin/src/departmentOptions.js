import React from 'react';

export const DEPARTMENT_OPTIONS = [
  'School of Computer and Information Sciences (SCIS)',
  'School of Law',
  'School of Social and Natural Sciences (SSNS)',
  'School of Business and Accountancy (SBA)',
  'School of Teacher Education (STED)',
  'School of Nursing and Allied Health Sciences (SNAHS)',
  'College of Criminal Justice Education (CCJE)',
  'College of Engineering and Architecture (CEA)',
];

export const ALL_DEPARTMENTS_OPTION = 'All Departments';

export function getDepartmentValue(record = {}) {
  return record.department || record.course || record.program || record.specialization || '';
}

export function getDepartmentLabel(record = {}, fallback = '') {
  return getDepartmentValue(record) || fallback;
}

export function DepartmentSelect({
  value,
  onChange,
  includeAll = false,
  allLabel = ALL_DEPARTMENTS_OPTION,
  placeholder = 'Select department',
  required = false,
  className = '',
  style,
}) {
  const options = includeAll ? [allLabel, ...DEPARTMENT_OPTIONS] : DEPARTMENT_OPTIONS;
  return React.createElement(
    'select',
    {
      required,
      value: value || (includeAll ? allLabel : ''),
      onChange: (e) => onChange?.(e.target.value),
      className,
      style,
    },
    [
      !includeAll ? React.createElement('option', { key: '__placeholder', value: '' }, placeholder) : null,
      ...options.map((option) => React.createElement('option', { key: option, value: option }, option)),
    ].filter(Boolean)
  );
}
