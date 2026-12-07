import portfolioData from './portfolioContent.json';
import { getGalleryImage, getSlotImage } from '../journey/selectors';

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
 * The gallery image behind a section: its journey slot if it has one,
 * otherwise (until Phase 2 replaces those backdrops with rendered scenes)
 * its `legacyImage`. Returns {} when nothing resolves.
 * @param {string} section - Section name
 * @returns {Object} Gallery image entry ({ src, title, caption, credit, ... })
 */
export const getSectionImage = (section) => {
  const data = getSectionData(section);
  const image = data.imageSlot ? getSlotImage(data.imageSlot) : getGalleryImage(data.legacyImage);
  return image || {};
};

/**
 * Get personal information
 * @returns {Object} Personal information
 */
export const getPersonalInfo = () => {
  return portfolioData.personal || {};
};

/**
 * Get UI text and labels
 * @returns {Object} UI text configuration
 */
export const getUIText = () => {
  return portfolioData.ui || {};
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
