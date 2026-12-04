/**
 * The business behind the site. Fill these in before launch; every help and legal page reads from here.
 * While a value is empty the pages show a marker such as "[to be added: registered business name]".
 */
export const BUSINESS = {
  legalName: '',
  registeredAddress: '',
  companyNumber: '',
  contactEmail: 'hello@carsipazar.co.uk',
  sellerEmail: 'partners@carsipazar.co.uk'
} as const;

export const BUSINESS_LABELS: Record<keyof typeof BUSINESS, string> = {
  legalName: 'registered business name',
  registeredAddress: 'registered address',
  companyNumber: 'company number',
  contactEmail: 'contact email address',
  sellerEmail: 'seller support email address'
};

export const LAST_UPDATED = '2 December 2026';
export const LAST_UPDATED_ISO = '2026-12-02';
