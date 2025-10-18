import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Optimizaciones para producción
  poweredByHeader: false,
  compress: true,
  
  // Configuración para desarrollo y producción
  eslint: {
    // Solo advertir sobre errores de ESLint en desarrollo, ignorar en build
    ignoreDuringBuilds: true,
  },
  typescript: {
    // Solo advertir sobre errores de TypeScript en desarrollo
    ignoreBuildErrors: true,
  },
  
  // Configuración de imágenes
  images: {
    domains: ['190.12.52.199', 'api.megadb.codigo.plus'],
    unoptimized: false,
  },
  
  // Variables de entorno públicas
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
    NEXT_PUBLIC_API_VERSION: process.env.NEXT_PUBLIC_API_VERSION,
    NEXT_PUBLIC_API_TIMEOUT: process.env.NEXT_PUBLIC_API_TIMEOUT,
    NEXT_PUBLIC_DEBUG_API: process.env.NEXT_PUBLIC_DEBUG_API,
  },
  
  // Configuración de headers de seguridad
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'origin-when-cross-origin',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
