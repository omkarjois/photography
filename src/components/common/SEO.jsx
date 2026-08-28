import { useEffect } from 'react';

const DEFAULT_TITLE = 'Omkar Jois Photography | Fine Art Wildlife & Landscape Portfolio';
const DEFAULT_DESCRIPTION = 'Official portfolio of Omkar Jois, fine art wildlife & landscape photographer. Capturing raw nature, Himalayan expeditions, rare wildlife moments, and documentary cinema.';
const BASE_URL = 'https://omkarjoisphotography.com';
const DEFAULT_IMAGE = `${BASE_URL}/images/logo.png`;

export default function SEO({ title, description, image, path = '' }) {
  const fullTitle = title ? `${title} | Omkar Jois Photography` : DEFAULT_TITLE;
  const metaDescription = description || DEFAULT_DESCRIPTION;
  const canonicalUrl = `${BASE_URL}${path}`;
  const metaImage = image || DEFAULT_IMAGE;

  useEffect(() => {
    // 1. Update Title
    document.title = fullTitle;

    // Helper to update or create meta tag
    const updateMeta = (nameAttr, attrValue, content) => {
      let element = document.querySelector(`meta[${nameAttr}="${attrValue}"]`);
      if (!element) {
        element = document.createElement('meta');
        element.setAttribute(nameAttr, attrValue);
        document.head.appendChild(element);
      }
      element.setAttribute('content', content);
    };

    // Helper to update link tag
    const updateLink = (rel, href) => {
      let element = document.querySelector(`link[rel="${rel}"]`);
      if (!element) {
        element = document.createElement('link');
        element.setAttribute('rel', rel);
        document.head.appendChild(element);
      }
      element.setAttribute('href', href);
    };

    // 2. Standard Meta
    updateMeta('name', 'description', metaDescription);
    updateMeta('name', 'title', fullTitle);
    updateLink('canonical', canonicalUrl);

    // 3. Open Graph
    updateMeta('property', 'og:title', fullTitle);
    updateMeta('property', 'og:description', metaDescription);
    updateMeta('property', 'og:url', canonicalUrl);
    updateMeta('property', 'og:image', metaImage);

    // 4. Twitter Card
    updateMeta('name', 'twitter:title', fullTitle);
    updateMeta('name', 'twitter:description', metaDescription);
    updateMeta('name', 'twitter:url', canonicalUrl);
    updateMeta('name', 'twitter:image', metaImage);

  }, [fullTitle, metaDescription, canonicalUrl, metaImage]);

  return null;
}
