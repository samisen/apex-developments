/** Where an item of a collection shows up on the public site. */
export function sitePathFor(collection: string, row: Record<string, unknown>): string | null {
  switch (collection) {
    case 'projects':
      return `/projects/${row['slug']}`;
    case 'insights':
      return `/insights/${row['slug']}`;
    case 'areas':
      return '/locations';
    case 'heroSlides':
      return '/';
    case 'ownerProfiles':
    case 'process':
    case 'faqs':
      return '/how-we-build';
    case 'marketYields':
      return '/opportunity';
    default:
      return null;
  }
}
