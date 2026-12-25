export type DayPickerOption = 'all' | number;

export interface DayPickerState {
  value: string;
  options: DayPickerOption[];
  placeholder: boolean;
}

export function dayPickerOptions(
  mapDayFilter: number | 'all',
  availableDays: readonly number[],
): DayPickerState {
  if (mapDayFilter === 'all') {
    return {
      value: '',
      options: [...availableDays],
      placeholder: true,
    };
  }
  return {
    value: String(mapDayFilter),
    options: ['all', ...availableDays],
    placeholder: false,
  };
}
