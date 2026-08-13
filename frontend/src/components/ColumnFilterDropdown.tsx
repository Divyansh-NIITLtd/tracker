import React, { useState, useEffect, useRef } from 'react';

export interface ColumnFilter {
    operator: '<=' | '>=' | '=' | '>' | '<';
    value: number | string;
    displayLabel?: string;
}

export interface FilterPreset {
    label: string;
    operator: '<=' | '>=' | '=' | '>' | '<';
    value: number | string;
}

interface ColumnFilterDropdownProps {
    columnKey: string;
    title: string;
    align?: 'left' | 'center' | 'right';
    presets: FilterPreset[];
    currentFilter?: ColumnFilter;
    onApplyFilter: (filter: ColumnFilter | undefined) => void;
    isOpen: boolean;
    onToggle: () => void;
    onClose: () => void;
    isRatingColumn?: boolean;
    currencyFormat?: boolean;
    isPercentColumn?: boolean;
    isTextColumn?: boolean;
}

const RATING_OPTIONS = [
    'Outstanding',
    'Exceeds Expectations',
    'Meets Expectations',
    'Needs Improvement'
];

export const ColumnFilterDropdown: React.FC<ColumnFilterDropdownProps> = ({
    title,
    align = 'center',
    presets,
    currentFilter,
    onApplyFilter,
    isOpen,
    onToggle,
    onClose,
    isRatingColumn = false,
    currencyFormat = false,
    isPercentColumn = false,
    isTextColumn = false,
}) => {
    const dropdownRef = useRef<HTMLDivElement>(null);

    // Custom filter form state
    const [customOperator, setCustomOperator] = useState<'<=' | '>=' | '=' | '>' | '<'>('<=');
    const [customValue, setCustomValue] = useState<string>(
        isRatingColumn ? RATING_OPTIONS[0] : ''
    );

    // Sync internal custom state with currentFilter when opened
    useEffect(() => {
        if (isOpen) {
            if (currentFilter) {
                setCustomOperator(currentFilter.operator);
                setCustomValue(String(currentFilter.value));
            } else {
                setCustomOperator('<=');
                setCustomValue(isRatingColumn ? RATING_OPTIONS[0] : '');
            }
        }
    }, [isOpen, currentFilter, isRatingColumn]);

    // Handle outside click
    useEffect(() => {
        if (!isOpen) return;
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                onClose();
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [isOpen, onClose]);

    const handlePresetClick = (preset: FilterPreset) => {
        onApplyFilter({
            operator: preset.operator,
            value: preset.value,
            displayLabel: preset.label
        });
        onClose();
    };

    const handleApplyCustom = (e: React.FormEvent) => {
        e.preventDefault();
        if (customValue === '' || customValue === undefined || customValue === null) {
            return;
        }

        if (isRatingColumn || isTextColumn) {
            onApplyFilter({
                operator: customOperator,
                value: customValue,
                displayLabel: `${customOperator} "${customValue}"`
            });
        } else if (isPercentColumn) {
            let numVal = Number(customValue);
            if (!isNaN(numVal)) {
                if (Math.abs(numVal) > 1) {
                    numVal = numVal / 100;
                }
                onApplyFilter({
                    operator: customOperator,
                    value: numVal,
                    displayLabel: `${customOperator} ${(numVal * 100).toFixed(1)}%`
                });
            }
        } else {
            const parsedVal = Number(customValue);
            onApplyFilter({
                operator: customOperator,
                value: isNaN(parsedVal) ? customValue : parsedVal,
                displayLabel: `${customOperator} ${customValue}`
            });
        }
        onClose();
    };

    const handleClear = () => {
        onApplyFilter(undefined);
        onClose();
    };

    // Align positioning
    let alignClasses = 'left-0';
    if (align === 'center') alignClasses = 'left-1/2 -translate-x-1/2';
    if (align === 'right') alignClasses = 'right-0';

    return (
        <div className="relative inline-block text-left" ref={dropdownRef}>
            {/* Header Label + Filter Trigger */}
            <button
                type="button"
                onClick={(e) => {
                    e.stopPropagation();
                    onToggle();
                }}
                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-bold transition-all focus:outline-none select-none ${currentFilter
                    ? 'bg-purple-100/90 text-purple-800 border border-purple-300 shadow-sm'
                    : 'text-gray-600 hover:text-purple-700 hover:bg-purple-50/60'
                    }`}
                title={`Filter by ${title}`}
            >
                <span>{title}</span>
                <svg
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${isOpen ? 'rotate-180 text-purple-700' : currentFilter ? 'text-purple-700 font-bold scale-110' : 'text-gray-400 hover:text-purple-600'
                        }`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                >
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={currentFilter ? '2.5' : '2'}
                        d="M19 9l-7 7-7-7"
                    />
                </svg>
                {currentFilter && (
                    <span className="ml-0.5 px-1.5 py-0.2 text-[10px] font-black bg-purple-700 text-white rounded-full">
                        {currentFilter.operator}
                        {typeof currentFilter.value === 'number'
                            ? isPercentColumn
                                ? `${(currentFilter.value * 100).toFixed(0)}%`
                                : currencyFormat
                                    ? (currentFilter.value >= 100000 ? `${(currentFilter.value / 100000).toFixed(0)}L` : currentFilter.value)
                                    : currentFilter.value
                            : currentFilter.value}
                    </span>
                )}
            </button>

            {/* Popover Dropdown Menu */}
            {isOpen && (
                <div
                    onClick={(e) => e.stopPropagation()}
                    className={`absolute top-full mt-2 w-64 bg-white rounded-2xl shadow-xl border border-gray-200 p-3.5 z-50 text-xs normal-case text-gray-800 ${alignClasses}`}
                    style={{ minWidth: '220px' }}
                >
                    {/* Header */}
                    <div className="flex items-center justify-between border-b border-gray-100 pb-2 mb-2.5">
                        <span className="font-bold text-gray-800 text-[11px] uppercase tracking-wider flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-purple-600"></span>
                            {title} Filter
                        </span>
                        {currentFilter && (
                            <button
                                type="button"
                                onClick={handleClear}
                                className="text-[10px] font-bold text-rose-600 hover:text-rose-800 hover:underline"
                            >
                                Reset
                            </button>
                        )}
                    </div>

                    {/* Presets Section */}
                    <div className="mb-3">
                        <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                            Threshold Options
                        </label>
                        <div className="grid grid-cols-2 gap-1.5">
                            {presets.map((p, idx) => {
                                const isSelected =
                                    currentFilter &&
                                    currentFilter.operator === p.operator &&
                                    currentFilter.value === p.value;
                                return (
                                    <button
                                        key={idx}
                                        type="button"
                                        onClick={() => handlePresetClick(p)}
                                        className={`px-2.5 py-1.5 rounded-xl text-left font-bold transition-all text-[11px] border ${isSelected
                                            ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                                            : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-purple-50 hover:border-purple-200 hover:text-purple-700'
                                            }`}
                                    >
                                        {p.label}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Custom Filter Section */}
                    <div className="pt-2 border-t border-gray-100">
                        <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                            Custom Filter
                        </label>
                        <form onSubmit={handleApplyCustom} className="space-y-2">
                            <div className="flex items-center gap-1.5">
                                {/* Operator Selector */}
                                <select
                                    value={customOperator}
                                    onChange={(e) => setCustomOperator(e.target.value as any)}
                                    className="bg-gray-50 border border-gray-200 text-gray-800 font-bold text-xs rounded-xl px-2 py-1.5 focus:outline-none focus:border-purple-500 focus:bg-white"
                                >
                                    <option value="<=">{'\u2264'}</option>
                                    <option value=">=">{'\u2265'}</option>
                                    <option value="=">{'='}</option>
                                    <option value=">">{'>'}</option>
                                    <option value="<">{'<'}</option>
                                </select>

                                {/* Value Input or Select */}
                                {isRatingColumn ? (
                                    <select
                                        value={customValue}
                                        onChange={(e) => setCustomValue(e.target.value)}
                                        className="flex-1 bg-gray-50 border border-gray-200 text-gray-800 font-bold text-xs rounded-xl px-2 py-1.5 focus:outline-none focus:border-purple-500 focus:bg-white truncate"
                                    >
                                        {RATING_OPTIONS.map((opt) => (
                                            <option key={opt} value={opt}>
                                                {opt}
                                            </option>
                                        ))}
                                    </select>
                                ) : isTextColumn ? (
                                    <input
                                        type="text"
                                        placeholder="Text..."
                                        value={customValue}
                                        onChange={(e) => setCustomValue(e.target.value)}
                                        className="flex-1 w-full bg-gray-50 border border-gray-200 text-gray-800 font-medium text-xs rounded-xl px-2.5 py-1.5 focus:outline-none focus:border-purple-500 focus:bg-white placeholder-gray-400"
                                    />
                                ) : (
                                    <input
                                        type="number"
                                        step="any"
                                        placeholder={isPercentColumn ? "Value % (e.g. 25)" : "Value..."}
                                        value={customValue}
                                        onChange={(e) => setCustomValue(e.target.value)}
                                        className="flex-1 w-full bg-gray-50 border border-gray-200 text-gray-800 font-medium text-xs rounded-xl px-2.5 py-1.5 focus:outline-none focus:border-purple-500 focus:bg-white placeholder-gray-400"
                                    />
                                )}
                            </div>

                            {/* Action Buttons */}
                            <div className="flex items-center gap-1.5 pt-1">
                                <button
                                    type="submit"
                                    className="flex-1 bg-purple-600 hover:bg-purple-700 text-white font-bold py-1.5 px-3 rounded-xl transition-colors text-center text-xs shadow-sm"
                                >
                                    Apply Custom
                                </button>
                                {currentFilter && (
                                    <button
                                        type="button"
                                        onClick={handleClear}
                                        className="bg-gray-100 hover:bg-gray-200 text-gray-600 font-bold py-1.5 px-2.5 rounded-xl transition-colors text-xs"
                                    >
                                        Clear
                                    </button>
                                )}
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};
