const titleCase = (s) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

/**
 * The accessible name says which section a stop is, so a screen reader user
 * finds "Contact" without knowing the space theme. It starts with the
 * visible label (WCAG 2.5.3, so voice control can say what it sees) and adds
 * the section's name when that is a different word: "Singularity, Contact".
 */
export const stopName = ({ name, label }) =>
  name.toUpperCase() === label ? name : `${titleCase(label)}, ${name}`;
