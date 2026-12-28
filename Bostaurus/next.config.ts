import type { NextConfig } from "next";
import { validateProductionEnvironment } from "./src/server/config";

validateProductionEnvironment();

const production = process.env.APP_ENV === "production";
const contentSecurityPolicy = (allowDevelopmentEval: boolean) =>
  [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    `script-src 'self' 'unsafe-inline'${allowDevelopmentEval ? " 'unsafe-eval'" : ""} https://checkout.razorpay.com`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "connect-src 'self' https://api.razorpay.com https://*.razorpay.com",
    "frame-src https://api.razorpay.com https://*.razorpay.com https://checkout.razorpay.com",
  ].join("; ");

export function securityHeaders(
  isProduction: boolean,
  isDevelopment = process.env.NODE_ENV === "development",
) {
  return [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "X-Frame-Options", value: "DENY" },
    {
      key: "Content-Security-Policy",
      value: contentSecurityPolicy(isDevelopment && !isProduction),
    },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    ...(isProduction
      ? [
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
        ]
      : []),
  ];
}

const config: NextConfig = {
  poweredByHeader: false,
  outputFileTracingIncludes: {
    "/api/v1/admin/reports/**": ["./assets/fonts/*.ttf", "./assets/demo-reports/*.pdf"],
    "/api/v1/reports/**": ["./assets/fonts/*.ttf", "./assets/demo-reports/*.pdf"],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders(production),
      },
    ];
  },
};
export default config;
