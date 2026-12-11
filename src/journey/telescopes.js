/**
 * The telescopes the gallery can show (one source of truth for the Now
 * passing card, the data-integrity test and the image scripts). `label` is
 * the short name on the card, `name` its full name, `light` what part of the
 * spectrum its pictures show.
 */
export const TELESCOPES = {
  webb: { label: 'Webb', name: 'James Webb Space Telescope', light: 'Infrared' },
  hubble: { label: 'Hubble', name: 'Hubble Space Telescope', light: 'Visible light' },
  roman: { label: 'Roman', name: 'Nancy Grace Roman Space Telescope', light: 'Near-infrared' },
};

export const getTelescope = (id) => (Object.hasOwn(TELESCOPES, id ?? '') ? TELESCOPES[id] : undefined);
