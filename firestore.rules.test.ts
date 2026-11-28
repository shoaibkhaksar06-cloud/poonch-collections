/**
 * Dirty Dozen Security Specification Tests for POONCH COLLECTIONS
 * Intended for execution with @firebase/rules-unit-testing against the Firestore emulator.
 */

export const DIRTY_DOZEN_SECURITY_CASES = [
  { id: 1, name: 'Unauthenticated Product Creation', path: 'products/p1', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Unauthenticated Product Deletion', path: 'products/p1', op: 'delete', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Public Read of Unavailable Product', path: 'products/out_of_stock', op: 'get', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Public Unfiltered List on Products', path: 'products', op: 'list', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Public Read of Inactive Category', path: 'categories/hidden_cat', op: 'get', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Public Read of Admin Settings', path: 'settings/admin', op: 'get', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Public List of AdminUsers', path: 'adminUsers', op: 'list', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Self-Assigned Admin Escalation', path: 'adminUsers/attacker', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Unverified Email Spoofing Bypass', path: 'products/p1', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Shadow Field Injection on Product Update', path: 'products/p1', op: 'update', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Orphaned Product Creation (Missing Category)', path: 'products/p1', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Client Timestamp Forgery / ID Poisoning', path: 'products/p1', op: 'create', expected: 'PERMISSION_DENIED' },
] as const;
