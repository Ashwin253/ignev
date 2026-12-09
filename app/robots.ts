
import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.evplse.com').replace(/\/+$/, '');

  return {
   rules: [
      {
        userAgent: "Googlebot",
          allow: ['/', '/event/'],
        disallow: ['/team', '/wordplay'], // Internal tools must stay out of search
      },
      {
        userAgent: ["Mediapartners-Google", "Google-Display-Ads-Bot"],
          allow: ['/', '/event/'],
        disallow: ['/team', '/wordplay'],
    },
      {
        userAgent: "FacebookExternalHit",
      allow: ['/', '/event/'],
        disallow: ['/team', '/wordplay'],
      },
      {
        userAgent:["GPTBot", "MetaBot", "MetaAdsBot", "MetaBusinessBot","OAI-SearchBot","ChatGPT-User"],
      allow: ['/', '/event/'],
        disallow: ['/team', '/wordplay'],
      },
      {
        userAgent: "DuckDuckGoBot",    
      allow: ['/', '/event/'],
        disallow: ['/team', '/wordplay'],
      },
      {
        userAgent: "YandexMobileBot",
      allow: ['/', '/event/'],
        disallow: ['/team', '/wordplay'],
      },
      {
        userAgent: "Baiduspider",
      allow: ['/', '/event/'],
        disallow: ['/team', '/wordplay'],
      },
      {
        userAgent: [
          "Applebot",
          "Bingbot",
          "Slurp",
          "AhrefsBot",
          "AhrefsSiteAudit",
          "BingPreview",
          "SiteAuditBot",
        ],
      allow: ['/', '/event/'],
        disallow: ['/team', '/wordplay'],
      },
      {
        userAgent: "*",
      allow: ['/', '/event/'],
        disallow: ['/team', '/wordplay'],
      },
    ],
    
    sitemap: [
      `${baseUrl}/sitemap.xml`,
      `${baseUrl}/news-sitemap.xml`,
    ],
  };
}

