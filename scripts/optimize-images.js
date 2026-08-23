#!/usr/bin/env node
/**
 * One-off dev utility to convert the site's raster background/profile images
 * to WebP. Not part of the build — run manually with:
 *
 *   node scripts/optimize-images.js
 *
 * Background images (PNG/JPG photographs) are resized to a max width of
 * 1920px (only downscaled, never upscaled) and encoded to WebP quality 78.
 * The profile image is resized to 256x256 (fit: 'cover') and encoded to
 * WebP quality 82. Outputs are written next to the originals with a
 * `.webp` extension; originals are left untouched by this script.
 */
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const BACKGROUND_DIR = path.join(__dirname, '..', 'public', 'assets', 'images', 'background');
const PROFILE_IMAGE = path.join(__dirname, '..', 'public', 'assets', 'images', 'profile-image.jpeg');

const BACKGROUND_FILES = [
  'ring-nebula.png',
  'pillars-of-creation.png',
  'spiral-galaxy-ngc-4254.png',
  'cosmic-cliffs-carina-nebula.png',
  'cats-paw-nebula.jpg',
  'herbig-haro-211.jpg'
];

const MAX_BACKGROUND_WIDTH = 1920;
const BACKGROUND_QUALITY = 78;
const PROFILE_SIZE = 256;
const PROFILE_QUALITY = 82;

async function convertBackground(fileName) {
  const inputPath = path.join(BACKGROUND_DIR, fileName);
  if (!fs.existsSync(inputPath)) {
    console.warn(`Skipping missing file: ${inputPath}`);
    return;
  }

  const outputPath = inputPath.replace(/\.(png|jpe?g)$/i, '.webp');
  const image = sharp(inputPath);
  const metadata = await image.metadata();

  const pipeline = image.resize({
    width: metadata.width && metadata.width > MAX_BACKGROUND_WIDTH ? MAX_BACKGROUND_WIDTH : undefined,
    withoutEnlargement: true
  });

  await pipeline.webp({ quality: BACKGROUND_QUALITY }).toFile(outputPath);

  const before = fs.statSync(inputPath).size;
  const after = fs.statSync(outputPath).size;
  console.log(
    `${fileName} -> ${path.basename(outputPath)}: ${(before / 1024).toFixed(0)}KB -> ${(after / 1024).toFixed(0)}KB ` +
    `(${metadata.width}x${metadata.height})`
  );
}

async function convertProfileImage() {
  if (!fs.existsSync(PROFILE_IMAGE)) {
    console.warn(`Skipping missing file: ${PROFILE_IMAGE}`);
    return;
  }

  const outputPath = PROFILE_IMAGE.replace(/\.jpe?g$/i, '.webp');
  await sharp(PROFILE_IMAGE)
    .resize(PROFILE_SIZE, PROFILE_SIZE, { fit: 'cover' })
    .webp({ quality: PROFILE_QUALITY })
    .toFile(outputPath);

  const before = fs.statSync(PROFILE_IMAGE).size;
  const after = fs.statSync(outputPath).size;
  console.log(
    `profile-image.jpeg -> ${path.basename(outputPath)}: ${(before / 1024).toFixed(0)}KB -> ${(after / 1024).toFixed(0)}KB ` +
    `(${PROFILE_SIZE}x${PROFILE_SIZE})`
  );
}

async function main() {
  for (const file of BACKGROUND_FILES) {
    // eslint-disable-next-line no-await-in-loop
    await convertBackground(file);
  }
  await convertProfileImage();
}

main().catch((error) => {
  console.error('Image optimization failed:', error);
  process.exit(1);
});
