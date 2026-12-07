import portfolioData from './portfolioContent.json';
import { getSlotImage } from '../journey/selectors';

/**
 * Custom hook to get portfolio content data
 * @returns {Object} Portfolio content data
 */
export const usePortfolioData = () => {
  return portfolioData;
};

/**
 * Get specific section data
 * @param {string} section - Section name (home, about, experience, etc.)
 * @returns {Object} Section data
 */
export const getSectionData = (section) => {
  return portfolioData[section] || {};
};

/**
 * The gallery image behind a section's journey slot, or {} for sections
 * whose scenery is rendered (home, certificates, contact).
 * @param {string} section - Section name
 * @returns {Object} Gallery image entry ({ src, title, caption, credit, ... })
 */
export const getSectionImage = (section) => {
  const { imageSlot } = getSectionData(section);
  return (imageSlot && getSlotImage(imageSlot)) || {};
};

/**
 * Get personal information
 * @returns {Object} Personal information
 */
export const getPersonalInfo = () => {
  return portfolioData.personal || {};
};

/**
 * Calculate certificate statistics
 * @returns {Object} Certificate statistics
 */
export const getCertificateStats = () => {
  const certifications = portfolioData.certificates?.certifications || [];
  
  return {
    total: certifications.length,
    active: certifications.filter(cert =>
      !cert.expiryDate || new Date(cert.expiryDate) > new Date()
    ).length
  };
};

export default portfolioData;
