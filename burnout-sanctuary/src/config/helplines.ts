// Verify these before launch. Add regions as you expand.
export interface Helpline {
  region: string;
  name: string;
  contact: string;
  tel: string;
}

export const HELPLINES: readonly Helpline[] = [
  { region: 'India', name: 'Tele-MANAS', contact: '14416 (or 1-800-891-4416)', tel: '14416' },
  { region: 'India', name: 'KIRAN', contact: '1800-599-0019', tel: '18005990019' },
];

export const FIND_HELP_URL = 'https://findahelpline.com';
