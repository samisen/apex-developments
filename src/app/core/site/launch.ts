/** Set in angular.json (build → options → define). */
declare const APEX_LAUNCHED: boolean | undefined;

/**
 * Whether the site is open to the public. While it is false, visitors need the
 * access code, the prerendered pages hold only that door, and search engines
 * are told not to list anything. To launch, change APEX_LAUNCHED in angular.json.
 */
export const LAUNCHED: boolean = typeof APEX_LAUNCHED !== 'undefined' && APEX_LAUNCHED;
