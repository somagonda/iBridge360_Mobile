/** Public company & social URLs (in-app browser / external app). */
export const companyLinks = {
  instagram: 'https://www.instagram.com/ibridge360/',
  youtube: 'https://www.youtube.com/@ibridge360',
  linkedInCompany: 'https://www.linkedin.com/company/ibridge360',
  facebook: 'https://www.facebook.com/iBridge360/',
  linkedInAman: 'https://www.linkedin.com/in/amanmustafa/',
  linkedInRajesh: 'https://www.linkedin.com/in/rajesh-shanmugam-12930b1/',
  website: 'https://ibridge360.com/',
} as const;

export const companyContact = {
  phoneDisplay: '+91 96112 60360',
  /** E.164-style dial string for the same number */
  phoneTel: 'tel:+919611260360',
  email: 'support@ibridge360.com',
  /** Head office — Bengaluru */
  headOfficeAddressLines: [
    'iBridge360 Edtech Pvt Ltd.',
    'No 14, 3rd Floor, 5th Main, 38th Cross Rd, 5th Block, Jayanagar,',
    'Bengaluru, Karnataka 560041',
  ],
  /** Branch office — Hassan */
  branchOfficeAddressLines: [
    'Channakeshava Arcade',
    'Opp. Mathrushree Kalyan Mantapa, Sub Register Office Road',
    'Kuvempu Nagar, Hassan, Karnataka 573201',
  ],
} as const;
