/**
 * Content can carry owner placeholders ("TODO: Live / Beta"). The UI must
 * never render one (plan rule 4), so every optional field goes through these.
 */
export const isTodo = (value) => typeof value === 'string' && value.trim().toUpperCase().startsWith('TODO');

/** The value, or undefined when it is empty or a TODO placeholder. */
export const shown = (value) => (value == null || value === '' || isTodo(value) ? undefined : value);

/** The array without empty or TODO entries (never undefined). */
export const shownList = (list) => (Array.isArray(list) ? list.filter((v) => shown(v) !== undefined) : []);
